import path from 'node:path';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { me } from '../../context.js';
import { nextNumber } from '../../db.js';
import {
  citizenBooking,
  citizenLicense,
  citizenNotification,
  citizenProfile,
  citizenReceipt,
  citizenViolation,
  violationInclude,
} from '../../dto.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { sniffMime } from '../../lib/files.js';
import { checkPassword, hashPassword, passwordSchema } from '../../lib/passwords.js';
import { coordsLabel, distanceKm, sha256Hex } from '../../lib/util.js';
import { messages, notifyStaffWith } from '../../services/notify.js';

const idParam = z.object({ id: z.string().max(64) });

const cleanFileName = (name: string) =>
  path
    .basename(name)
    .replace(/[\p{Cc}\\/:*?"<>|]/gu, '_')
    .slice(0, 120) || 'file';

export const citizenRecordRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files, tokens, config } = app.ctx;

  /* ------------------------------------------------------------- account */

  app.get('/me', { schema: { tags: ['citizen'], summary: 'Current profile (also used to restore a session)' } }, async (request) =>
    citizenProfile(me(request)),
  );

  app.get('/me/notification-prefs', { schema: { tags: ['citizen'] } }, async (request) => {
    const c = me(request);
    return { requests: c.prefRequests, exams: c.prefExams, violations: c.prefViolations };
  });

  app.put(
    '/me/notification-prefs',
    { schema: { tags: ['citizen'], body: z.object({ requests: z.boolean(), exams: z.boolean(), violations: z.boolean() }) } },
    async (request) => {
      const b = request.body;
      const c = await db.citizen.update({
        where: { id: me(request).id },
        data: { prefRequests: b.requests, prefExams: b.exams, prefViolations: b.violations },
      });
      return { requests: c.prefRequests, exams: c.prefExams, violations: c.prefViolations };
    },
  );

  app.post(
    '/me/password',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Change password; returns a fresh token (older tokens stop working)',
        body: z.object({ current: z.string().min(1).max(128), next: passwordSchema }),
      },
    },
    async (request) => {
      const citizen = me(request);
      if (!(await checkPassword(request.body.current, citizen.passwordHash))) throw new AppError('WRONG_PASSWORD', 'current password is wrong');
      const updated = await db.citizen.update({
        where: { id: citizen.id },
        data: { passwordHash: await hashPassword(request.body.next), sessionVersion: { increment: 1 } },
      });
      return { token: await tokens.sign('citizen', { sub: updated.id, ver: updated.sessionVersion }) };
    },
  );

  /* ------------------------------------------------------------- uploads */

  app.post(
    '/uploads',
    {
      config: { rateLimit: { max: 60, timeWindow: '10 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Upload one file (multipart field "file"); max 5 MB; JPEG, PNG, WebP or PDF',
        description: '413 FILE_TOO_LARGE, 415 BAD_FILE_TYPE. Incident photos must be images.',
        querystring: z.object({ purpose: z.enum(['REQUEST_DOCUMENT', 'INCIDENT_PHOTO']) }),
      },
    },
    async (request, reply) => {
      const citizen = me(request);
      const part = await request.file();
      if (!part) throw new AppError('VALIDATION', 'missing file', undefined, { file: 'required' });
      const data = await part.toBuffer(); // throws 413 past the multipart size limit
      const mimeType = sniffMime(data);
      if (!mimeType || (request.query.purpose === 'INCIDENT_PHOTO' && mimeType === 'application/pdf')) {
        throw new AppError('BAD_FILE_TYPE', 'only JPEG, PNG, WebP or PDF files are accepted');
      }
      const upload = await db.upload.create({
        data: {
          citizenId: citizen.id,
          purpose: request.query.purpose,
          fileName: cleanFileName(part.filename),
          mimeType,
          sizeBytes: data.length,
          sha256: sha256Hex(data),
          blob: { create: { data: new Uint8Array(data) } },
        },
      });
      return reply.status(201).send({ id: upload.id, fileName: upload.fileName, mimeType, sizeBytes: upload.sizeBytes, url: files.url(upload.id) });
    },
  );

  /* ------------------------------------------------------- exams & licences */

  app.get('/exams/results', { schema: { tags: ['citizen'], summary: 'My graded exam attempts, newest first' } }, async (request) => {
    const rows = await db.examBooking.findMany({
      where: { request: { citizenId: me(request).id }, result: { not: null } },
      include: { slot: true },
      orderBy: [{ slot: { date: 'desc' } }, { slot: { time: 'desc' } }],
    });
    return rows.map(citizenBooking);
  });

  app.get('/licenses', { schema: { tags: ['citizen'], summary: 'My licences (with signed QR payloads)' } }, async (request) => {
    const rows = await db.licenseDocument.findMany({ where: { citizenId: me(request).id }, include: { citizen: true }, orderBy: { issueDate: 'desc' } });
    return rows.map((d) => citizenLicense(d, config.QR_SECRET));
  });

  /* ---------------------------------------------------- violations & payments */

  app.get('/violations', { schema: { tags: ['citizen'] } }, async (request) => {
    const rows = await db.violation.findMany({ where: { citizenId: me(request).id }, include: violationInclude, orderBy: { at: 'desc' } });
    return rows.map(citizenViolation);
  });

  app.get('/violations/:id', { schema: { tags: ['citizen'], params: idParam } }, async (request) => {
    const row = await db.violation.findFirst({ where: { id: request.params.id, citizenId: me(request).id }, include: violationInclude });
    if (!row) throw notFound('violation');
    return citizenViolation(row);
  });

  app.post(
    '/violations/:id/pay',
    {
      schema: {
        tags: ['citizen'],
        summary: 'Pay a violation (Idempotency-Key header required; a retry with the same key returns the same receipt)',
        params: idParam,
        headers: z.object({ 'idempotency-key': z.string().min(8).max(100) }),
      },
    },
    async (request) => {
      const citizen = me(request);
      const key = request.headers['idempotency-key'];
      const receipt = await db.$transaction(async (tx) => {
        const previous = await tx.payment.findUnique({ where: { idempotencyKey: key }, include: { violation: true } });
        if (previous) {
          if (previous.violationId !== request.params.id || previous.citizenId !== citizen.id) throw conflict('IDEMPOTENCY_KEY_REUSED');
          return previous;
        }
        const violation = await tx.violation.findFirst({ where: { id: request.params.id, citizenId: citizen.id } });
        if (!violation) throw notFound('violation');
        const { count } = await tx.violation.updateMany({ where: { id: violation.id, status: 'UNPAID' }, data: { status: 'PAID' } });
        if (count !== 1) throw conflict('ALREADY_PAID');
        // The e-payment gateway is out of scope: the payment is recorded as settled.
        return tx.payment.create({
          data: { receiptNo: await nextNumber(tx, 'receipt'), violationId: violation.id, citizenId: citizen.id, amount: violation.amount, idempotencyKey: key },
          include: { violation: true },
        });
      });
      request.log.info({ violationId: request.params.id, receiptNo: receipt.receiptNo }, 'violation paid');
      return citizenReceipt(receipt);
    },
  );

  app.get('/receipts', { schema: { tags: ['citizen'] } }, async (request) => {
    const rows = await db.payment.findMany({
      where: { citizenId: me(request).id },
      include: { violation: { select: { violationNo: true } } },
      orderBy: { paidAt: 'desc' },
    });
    return rows.map(citizenReceipt);
  });

  /* ------------------------------------------------------------- incidents */

  app.post(
    '/incidents',
    {
      config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Report a traffic incident; it is assigned to the nearest unit',
        body: z.object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          description: z.string().trim().min(10).max(1000),
          hasInjuries: z.boolean(),
          photoIds: z.array(z.uuid()).max(5).default([]),
        }),
      },
    },
    async (request, reply) => {
      const citizen = me(request);
      const b = request.body;
      if (b.photoIds.length > 0) {
        const owned = await db.upload.count({
          where: { id: { in: b.photoIds }, citizenId: citizen.id, purpose: 'INCIDENT_PHOTO', incidentPhotos: { none: {} } },
        });
        if (owned !== new Set(b.photoIds).size) throw new AppError('VALIDATION', 'invalid photos', undefined, { photoIds: 'unknown or already used upload' });
      }
      const units = await db.unit.findMany();
      const nearest = units.sort((a, c) => distanceKm(a.lat, a.lng, b.lat, b.lng) - distanceKm(c.lat, c.lng, b.lat, b.lng))[0];
      const incident = await db.$transaction(async (tx) => {
        const created = await tx.incident.create({
          data: {
            incidentNo: await nextNumber(tx, 'incident'),
            reporterId: citizen.id,
            description: b.description,
            hasInjuries: b.hasInjuries,
            lat: b.lat,
            lng: b.lng,
            locationLabel: coordsLabel(b.lat, b.lng),
            assignedUnitId: nearest?.id ?? null,
            photos: { create: [...new Set(b.photoIds)].map((uploadId) => ({ uploadId })) },
            ...(nearest ? { assignments: { create: { unitId: nearest.id, manual: false } } } : {}),
          },
        });
        await notifyStaffWith(tx, 'manage_incidents', messages.staffNewIncident(created.id, created.incidentNo, created.locationLabel));
        return created;
      });
      return reply.status(201).send({ id: incident.id, incidentNo: incident.incidentNo });
    },
  );

  /* --------------------------------------------------------- notifications */

  app.get('/notifications', { schema: { tags: ['citizen'] } }, async (request) => {
    const rows = await db.notification.findMany({ where: { citizenId: me(request).id }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.map(citizenNotification);
  });

  app.post('/notifications/:id/read', { schema: { tags: ['citizen'], params: idParam } }, async (request, reply) => {
    await db.notification.updateMany({ where: { id: request.params.id, citizenId: me(request).id, readAt: null }, data: { readAt: new Date() } });
    return reply.status(204).send();
  });
};
