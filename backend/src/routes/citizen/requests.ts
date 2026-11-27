import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { me } from '../../context.js';
import { nextNumber, type Tx } from '../../db.js';
import { citizenRequest, postponableBooking, requestInclude } from '../../dto.js';
import type { Citizen, FileType } from '../../generated/prisma/client.js';
import { ageOn, clock, dateToIso, daysBetween, isIsoDate, isoToDate, todayIso } from '../../lib/dates.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { BLOCKING_STATUSES, settingsOf, transition } from '../../services/licensing.js';
import { messages, notifyCitizen, notifyStaffWith } from '../../services/notify.js';
import { nameSchema, phoneSchema } from './auth.js';

const LICENSE_DOCS: FileType[] = ['ID_OR_PASSPORT', 'BIRTH_CERT', 'RESIDENCE_CERT', 'PERSONAL_PHOTO', 'CRIMINAL_RECORD_CERT'];
const CONVERSION_DOCS: FileType[] = ['PAPER_LICENSE'];

const draftSchema = z.object({
  type: z.enum(['NEW', 'RENEWAL', 'CONVERSION']),
  category: z.enum(['A', 'B']),
  passportName: nameSchema,
  contactPhone: phoneSchema,
  documents: z
    .array(
      z.object({
        type: z.enum(['ID_OR_PASSPORT', 'BIRTH_CERT', 'RESIDENCE_CERT', 'PERSONAL_PHOTO', 'CRIMINAL_RECORD_CERT', 'PAPER_LICENSE']),
        uploadId: z.uuid(),
        issueDate: z.string().refine(isIsoDate, 'expected YYYY-MM-DD').optional(),
        certificateNumber: z.string().trim().min(1).max(40).optional(),
      }),
    )
    .min(1)
    .max(6),
  renewedLicenseNo: z.string().trim().max(20).optional(),
  paperLicenseNumber: z.string().trim().min(3).max(30).optional(),
});
type Draft = z.infer<typeof draftSchema>;

/**
 * Server-side copy of the wizard rules (spec §0.8). The app checks the same
 * things for a good UX; the server is the authority.
 */
async function validateDraft(tx: Tx, citizen: Citizen, d: Draft, resubmittedId?: string): Promise<{ renewedLicenseId: string | null }> {
  const fields: Record<string, string> = {};
  const required = d.type === 'CONVERSION' ? CONVERSION_DOCS : LICENSE_DOCS;
  const types = d.documents.map((doc) => doc.type);
  if (new Set(types).size !== types.length) fields.documents = 'duplicate document type';
  for (const t of required) if (!types.includes(t)) fields[`documents.${t}`] = 'required';
  for (const t of types) if (!required.includes(t)) fields[`documents.${t}`] = 'not expected for this request type';

  const settings = await settingsOf(tx);
  const today = todayIso();
  for (const doc of d.documents) {
    if (doc.type === 'BIRTH_CERT' || doc.type === 'CRIMINAL_RECORD_CERT') {
      const limit = doc.type === 'BIRTH_CERT' ? settings.birthCertValidityDays : settings.criminalCertValidityDays;
      if (!doc.issueDate) fields[`documents.${doc.type}.issueDate`] = 'required';
      else if (doc.issueDate > today) fields[`documents.${doc.type}.issueDate`] = 'in the future';
      else if (daysBetween(doc.issueDate, today) > limit) fields[`documents.${doc.type}.issueDate`] = `older than ${limit} days`;
    }
    if (doc.type === 'CRIMINAL_RECORD_CERT' && !doc.certificateNumber) fields['documents.CRIMINAL_RECORD_CERT.certificateNumber'] = 'required';
  }
  if (d.type === 'CONVERSION' && !d.paperLicenseNumber) fields.paperLicenseNumber = 'required';
  if (d.type === 'RENEWAL' && !d.renewedLicenseNo) fields.renewedLicenseNo = 'required';
  if (d.type === 'NEW' && ageOn(dateToIso(citizen.birthDate), today) < (d.category === 'A' ? settings.minAgeA : settings.minAgeB)) {
    fields.category = 'below the minimum age for this category';
  }
  if (Object.keys(fields).length > 0) throw new AppError('VALIDATION', 'invalid request', undefined, fields);

  // Uploads must be the citizen's own request documents, not used by another request.
  const uploadIds = d.documents.map((doc) => doc.uploadId);
  const owned = await tx.upload.count({
    where: {
      id: { in: uploadIds },
      citizenId: citizen.id,
      purpose: 'REQUEST_DOCUMENT',
      requestDocuments: { none: resubmittedId ? { requestId: { not: resubmittedId } } : {} },
    },
  });
  if (owned !== uploadIds.length) throw new AppError('VALIDATION', 'invalid documents', undefined, { documents: 'unknown or already used upload' });

  const open = await tx.licenseRequest.findFirst({
    where: { citizenId: citizen.id, category: d.category, status: { in: BLOCKING_STATUSES }, ...(resubmittedId ? { id: { not: resubmittedId } } : {}) },
    select: { id: true },
  });
  if (open) throw conflict('HAS_OPEN_REQUEST');

  if (d.type === 'NEW') {
    const active = await tx.licenseDocument.findFirst({ where: { citizenId: citizen.id, category: d.category, status: 'ACTIVE' }, select: { id: true } });
    if (active) throw conflict('HAS_ACTIVE_LICENSE');
  }
  if (d.type === 'RENEWAL') {
    const old = await tx.licenseDocument.findFirst({
      where: { licenseNo: d.renewedLicenseNo, citizenId: citizen.id, category: d.category, status: { not: 'REPLACED' } },
      select: { id: true },
    });
    if (!old) throw new AppError('VALIDATION', 'invalid request', undefined, { renewedLicenseNo: 'no such licence of this category' });
    return { renewedLicenseId: old.id };
  }
  return { renewedLicenseId: null };
}

function requestData(d: Draft) {
  return {
    category: d.category,
    passportFirst: d.passportName.first,
    passportFather: d.passportName.father,
    passportGrandfather: d.passportName.grandfather,
    passportFamily: d.passportName.family,
    contactPhone: d.contactPhone,
    paperLicenseNumber: d.type === 'CONVERSION' ? (d.paperLicenseNumber ?? null) : null,
  };
}

const documentRows = (requestId: string, d: Draft) =>
  d.documents.map((doc) => ({
    requestId,
    fileType: doc.type,
    uploadId: doc.uploadId,
    issueDate: doc.issueDate ? isoToDate(doc.issueDate) : null,
    certificateNumber: doc.certificateNumber ?? null,
  }));

export const citizenRequestRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files } = app.ctx;

  app.get('/requests', { schema: { tags: ['citizen'], summary: 'My licence requests, newest first' } }, async (request) => {
    const rows = await db.licenseRequest.findMany({ where: { citizenId: me(request).id }, include: requestInclude, orderBy: { createdAt: 'desc' } });
    return rows.map((r) => citizenRequest(r, files));
  });

  app.get('/requests/:id', { schema: { tags: ['citizen'], params: z.object({ id: z.string().max(64) }) } }, async (request) => {
    const row = await db.licenseRequest.findFirst({ where: { id: request.params.id, citizenId: me(request).id }, include: requestInclude });
    if (!row) throw notFound('request');
    return citizenRequest(row, files);
  });

  app.post('/requests', { schema: { tags: ['citizen'], summary: 'Submit a new / renewal / conversion request', body: draftSchema } }, async (request, reply) => {
    const citizen = me(request);
    const d = request.body;
    const id = await db.$transaction(async (tx) => {
      const { renewedLicenseId } = await validateDraft(tx, citizen, d);
      const created = await tx.licenseRequest.create({
        data: { ...requestData(d), requestNo: await nextNumber(tx, 'request'), citizenId: citizen.id, type: d.type, renewedLicenseId },
      });
      await tx.requestDocument.createMany({ data: documentRows(created.id, d) });
      await tx.statusHistory.create({ data: { requestId: created.id, status: 'UNDER_REVIEW', actorType: 'CITIZEN', actorName: citizen.fullName } });
      await notifyStaffWith(tx, 'manage_license_requests', messages.staffNewRequest(created.id, created.requestNo));
      return created.id;
    });
    const row = await db.licenseRequest.findUniqueOrThrow({ where: { id }, include: requestInclude });
    return reply.status(201).send(citizenRequest(row, files));
  });

  app.post(
    '/requests/:id/postpone-exam',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 hour' } },
      schema: {
        tags: ['citizen'],
        summary: 'Cancel the current exam appointment (more than 24 h before it, at most twice); the administration sets a new date',
        params: z.object({ id: z.string().max(64) }),
      },
    },
    async (request) => {
      const citizen = me(request);
      await db.$transaction(async (tx) => {
        const r = await tx.licenseRequest.findFirst({ where: { id: request.params.id, citizenId: citizen.id }, include: requestInclude });
        if (!r) throw notFound('request');
        const booking = postponableBooking(r, clock.now());
        if (!booking) throw conflict('CANNOT_POSTPONE');
        const cancelled = await tx.examBooking.updateMany({ where: { id: booking.id, cancelledAt: null, result: null }, data: { cancelledAt: clock.now() } });
        if (cancelled.count !== 1) throw conflict('CANNOT_POSTPONE');
        // Free the seat for someone else.
        await tx.$executeRaw`UPDATE ExamSlot SET booked = booked - 1 WHERE id = ${booking.slotId} AND booked > 0`;
        await tx.licenseRequest.update({ where: { id: r.id }, data: { pendingExamType: booking.type, retryAvailableFrom: null } });
        await tx.statusHistory.create({
          data: { requestId: r.id, status: r.status, actorType: 'CITIZEN', actorName: citizen.fullName, note: 'تأجيل الموعد بطلب المواطن' },
        });
        await notifyCitizen(tx, citizen.id, 'exams', messages.examPostponed(r.id));
        await notifyStaffWith(tx, 'manage_exams', messages.staffExamPostponed(r.id, r.requestNo));
      });
      const row = await db.licenseRequest.findUniqueOrThrow({ where: { id: request.params.id }, include: requestInclude });
      return citizenRequest(row, files);
    },
  );

  app.put(
    '/requests/:id',
    { schema: { tags: ['citizen'], summary: 'Correct and resubmit a rejected request', params: z.object({ id: z.string().max(64) }), body: draftSchema } },
    async (request) => {
      const citizen = me(request);
      const d = request.body;
      await db.$transaction(async (tx) => {
        const existing = await tx.licenseRequest.findFirst({ where: { id: request.params.id, citizenId: citizen.id } });
        if (!existing) throw notFound('request');
        if (existing.status !== 'REJECTED') throw conflict('NOT_REJECTED');
        if (existing.type !== d.type) throw new AppError('VALIDATION', 'invalid request', undefined, { type: 'cannot change the request type' });
        const { renewedLicenseId } = await validateDraft(tx, citizen, d, existing.id);
        await tx.requestDocument.deleteMany({ where: { requestId: existing.id } });
        await tx.requestDocument.createMany({ data: documentRows(existing.id, d) });
        await tx.criminalReview.deleteMany({ where: { requestId: existing.id } });
        await transition(tx, existing.id, ['REJECTED'], 'UNDER_REVIEW', { type: 'CITIZEN', name: citizen.fullName }, {
          ...requestData(d),
          renewedLicenseId,
          rejectionReason: null,
        });
        await notifyStaffWith(tx, 'manage_license_requests', messages.staffNewRequest(existing.id, existing.requestNo));
      });
      const row = await db.licenseRequest.findUniqueOrThrow({ where: { id: request.params.id }, include: requestInclude });
      return citizenRequest(row, files);
    },
  );
};
