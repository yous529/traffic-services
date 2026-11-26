import type { FastifyPluginAsyncZod, ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { officerGuard, officerOf, type OfficerPrincipal } from '../../context.js';
import { nextNumber, type Db } from '../../db.js';
import { citizenLicense, citizenViolation, incidentInclude, incomingIncident, officerProfile, violationInclude } from '../../dto.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { businessRange, todayIso } from '../../lib/dates.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { burnPasswordCheck, checkPassword } from '../../lib/passwords.js';
import { coordsLabel, distanceKm, verifyQr } from '../../lib/util.js';
import { messages, notifyCitizen } from '../../services/notify.js';
import { nameSchema, nationalIdSchema } from '../citizen/auth.js';

/** Unassigned incidents within this radius of the unit are offered to it (open question 5 in DELIVERY-police.md). */
const INCOMING_RADIUS_KM = 100;

const idParam = z.object({ id: z.string().max(64) });

async function lookupResult(db: Db, qrSecret: string, doc: Prisma.LicenseDocumentGetPayload<{ include: { citizen: true } }> | null) {
  if (!doc) return { result: 'NOT_FOUND' as const };
  const unpaidViolations = await db.violation.count({ where: { nationalId: doc.citizen.nationalId, status: 'UNPAID' } });
  return { result: 'FOUND' as const, license: citizenLicense(doc, qrSecret), unpaidViolations };
}

function unitOf(officer: OfficerPrincipal) {
  if (!officer.unit) throw conflict('OFFICER_WITHOUT_UNIT');
  return officer.unit;
}

export const officerRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, tokens, files, config } = app.ctx;

  app.post(
    '/auth/login',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['officer'],
        summary: 'Traffic-officer sign-in with the employee number',
        body: z.object({ employeeNo: z.string().trim().min(1).max(20), password: z.string().min(1).max(128) }),
      },
    },
    async (request) => {
      const staff = await db.staff.findUnique({ where: { employeeNo: request.body.employeeNo }, include: { unit: true } });
      if (!staff || staff.kind !== 'OFFICER') {
        await burnPasswordCheck(request.body.password);
        throw new AppError('INVALID_CREDENTIALS');
      }
      if (!(await checkPassword(request.body.password, staff.passwordHash))) throw new AppError('INVALID_CREDENTIALS');
      if (staff.status !== 'ACTIVE') throw new AppError('ACCOUNT_SUSPENDED');
      return { token: await tokens.sign('officer', { sub: staff.id, ver: staff.sessionVersion }), officer: officerProfile(staff) };
    },
  );

  app.post('/auth/logout', { schema: { tags: ['officer'] } }, async (_request, reply) => reply.status(204).send());

  await app.register(async (plain) => {
    const secured = plain.withTypeProvider<ZodTypeProvider>();
    secured.addHook('onRequest', officerGuard(app.ctx));

    secured.get('/me', { schema: { tags: ['officer'] } }, async (request) => officerProfile(officerOf(request)));

    /* ------------------------------------------------------------ lookups */

    secured.post(
      '/lookup/qr',
      {
        schema: {
          tags: ['officer'],
          summary: 'Verify a licence QR code',
          description: 'result: FOUND {license, unpaidViolations} | NOT_FOUND | INVALID_CODE (malformed or forged signature).',
          body: z.object({ payload: z.string().max(300) }),
        },
      },
      async (request) => {
        const licenseNo = verifyQr(config.QR_SECRET, request.body.payload);
        if (!licenseNo) return { result: 'INVALID_CODE' as const };
        const doc = await db.licenseDocument.findUnique({ where: { licenseNo }, include: { citizen: true } });
        return lookupResult(db, config.QR_SECRET, doc);
      },
    );

    secured.get(
      '/lookup',
      { schema: { tags: ['officer'], summary: 'Find a licence by licence number or national number', querystring: z.object({ query: z.string().trim().min(1).max(20) }) } },
      async (request) => {
        const q = request.query.query.toUpperCase();
        // A national number may hold several licences: prefer a valid one, then the newest.
        const docs = await db.licenseDocument.findMany({
          where: { OR: [{ licenseNo: q }, { citizen: { nationalId: q } }] },
          include: { citizen: true },
          orderBy: { issueDate: 'desc' },
        });
        const best = docs.find((d) => d.status === 'ACTIVE') ?? docs[0] ?? null;
        return lookupResult(db, config.QR_SECRET, best);
      },
    );

    /* --------------------------------------------------------- violations */

    secured.post(
      '/violations',
      {
        schema: {
          tags: ['officer'],
          summary: 'Record a violation; the amount always comes from the law article',
          body: z.object({
            holderName: nameSchema,
            nationalId: nationalIdSchema,
            licenseNo: z.string().trim().max(20).optional(),
            plateNo: z.string().trim().max(20).optional(),
            articleId: z.string().max(64),
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
            notes: z.string().trim().max(500).default(''),
          }),
        },
      },
      async (request, reply) => {
        const officer = officerOf(request);
        const b = request.body;
        const article = await db.lawArticle.findFirst({ where: { id: b.articleId, active: true } });
        if (!article) throw new AppError('VALIDATION', 'invalid input', undefined, { articleId: 'unknown or inactive article' });
        if (b.licenseNo) {
          const doc = await db.licenseDocument.findUnique({ where: { licenseNo: b.licenseNo.toUpperCase() }, include: { citizen: { select: { nationalId: true } } } });
          if (!doc || doc.citizen.nationalId !== b.nationalId) {
            throw new AppError('VALIDATION', 'invalid input', undefined, { licenseNo: 'does not belong to this national number' });
          }
        }
        const owner = await db.citizen.findFirst({
          where: { nationalId: b.nationalId, status: { in: ['ACTIVE', 'SUSPENDED'] } },
          select: { id: true },
        });
        const violation = await db.$transaction(async (tx) => {
          const created = await tx.violation.create({
            data: {
              violationNo: await nextNumber(tx, 'violation'),
              citizenId: owner?.id ?? null,
              nationalId: b.nationalId,
              holderName: b.holderName,
              licenseNo: b.licenseNo?.toUpperCase() || null,
              plateNo: b.plateNo || null,
              articleId: article.id,
              amount: article.fine,
              lat: b.lat,
              lng: b.lng,
              locationLabel: coordsLabel(b.lat, b.lng),
              officerId: officer.id,
              notes: b.notes,
            },
            include: violationInclude,
          });
          if (owner) await notifyCitizen(tx, owner.id, 'violations', messages.newViolation(created.id, article.title));
          return created;
        });
        request.log.info({ violationNo: violation.violationNo, officerId: officer.id }, 'violation recorded');
        return reply.status(201).send(citizenViolation(violation));
      },
    );

    secured.get('/summary/today', { schema: { tags: ['officer'], summary: 'Today’s counters for the signed-in officer' } }, async (request) => {
      const officer = officerOf(request);
      const today = businessRange(todayIso(), todayIso());
      const [violationsRecorded, incidentsHandled] = await Promise.all([
        db.violation.count({ where: { officerId: officer.id, at: today } }),
        officer.unitId ? db.incident.count({ where: { assignedUnitId: officer.unitId, status: 'CLOSED', closedAt: today } }) : 0,
      ]);
      return { violationsRecorded, incidentsHandled };
    });

    /* ---------------------------------------------------------- incidents */

    /** Incidents a unit may see: assigned to it, or unassigned and near it. */
    async function visibleIncident(officer: OfficerPrincipal, id: string) {
      const unit = unitOf(officer);
      const incident = await db.incident.findUnique({ where: { id }, include: incidentInclude });
      if (!incident) throw notFound('incident');
      const visible =
        incident.assignedUnitId === unit.id ||
        (incident.assignedUnitId === null && distanceKm(unit.lat, unit.lng, incident.lat, incident.lng) < INCOMING_RADIUS_KM);
      if (!visible) throw notFound('incident');
      return { incident, unit };
    }

    secured.get('/incidents', { schema: { tags: ['officer'], summary: 'Incoming incidents for my unit, newest first' } }, async (request) => {
      const unit = unitOf(officerOf(request));
      const rows = await db.incident.findMany({
        where: { OR: [{ assignedUnitId: unit.id }, { assignedUnitId: null }] },
        include: incidentInclude,
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      return rows
        .filter((i) => i.assignedUnitId === unit.id || distanceKm(unit.lat, unit.lng, i.lat, i.lng) < INCOMING_RADIUS_KM)
        .map((i) => incomingIncident(i, unit, files));
    });

    secured.get('/incidents/:id', { schema: { tags: ['officer'], params: idParam } }, async (request) => {
      const { incident, unit } = await visibleIncident(officerOf(request), request.params.id);
      return incomingIncident(incident, unit, files);
    });

    secured.post('/incidents/:id/start', { schema: { tags: ['officer'], summary: 'Start processing (takes the incident for my unit)', params: idParam } }, async (request) => {
      const officer = officerOf(request);
      const { incident, unit } = await visibleIncident(officer, request.params.id);
      await db.$transaction(async (tx) => {
        const { count } = await tx.incident.updateMany({
          where: { id: incident.id, status: 'NEW', OR: [{ assignedUnitId: null }, { assignedUnitId: unit.id }] },
          data: { status: 'IN_PROGRESS', assignedUnitId: unit.id },
        });
        if (count !== 1) throw conflict('INCIDENT_STATE_CHANGED');
        if (incident.assignedUnitId !== unit.id) {
          await tx.incidentAssignment.create({ data: { incidentId: incident.id, unitId: unit.id, byStaffId: officer.id, manual: false } });
        }
      });
      const row = await db.incident.findUniqueOrThrow({ where: { id: incident.id }, include: incidentInclude });
      return incomingIncident(row, unit, files);
    });

    secured.post(
      '/incidents/:id/close',
      { schema: { tags: ['officer'], summary: 'Close an incident with a mandatory note', params: idParam, body: z.object({ note: z.string().trim().min(1).max(1000) }) } },
      async (request) => {
        const { incident, unit } = await visibleIncident(officerOf(request), request.params.id);
        const { count } = await db.incident.updateMany({
          where: { id: incident.id, status: 'IN_PROGRESS', assignedUnitId: unit.id },
          data: { status: 'CLOSED', closeNote: request.body.note, closedAt: new Date() },
        });
        if (count !== 1) throw conflict('INCIDENT_STATE_CHANGED');
        const row = await db.incident.findUniqueOrThrow({ where: { id: incident.id }, include: incidentInclude });
        return incomingIncident(row, unit, files);
      },
    );
  });
};
