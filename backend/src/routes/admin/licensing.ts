import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import { adminDocument, adminRequest, documentInclude, examSlot, requestInclude } from '../../dto.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { businessRange, dateToIso, isoToDate, todayIso } from '../../lib/dates.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { isoDateParam, listQuery, orderFor, pageArgs, pageOf } from '../../lib/paging.js';
import { bookSlot, issueDocument, recordResult, transition, type Actor } from '../../services/licensing.js';
import { audit, displayDate, messages, notifyCitizen } from '../../services/notify.js';

const idParam = z.object({ id: z.string().max(64) });
const actorOf = (staff: { id: string; fullName: string }): Actor => ({ type: 'STAFF', name: staff.fullName, staffId: staff.id });

export const adminLicensingRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files, config } = app.ctx;

  /* -------------------------------------------------------- licence requests */

  const requests = requirePermission('manage_license_requests');

  async function loadRequest(id: string, canSeeCriminal: boolean) {
    const row = await db.licenseRequest.findUnique({ where: { id }, include: requestInclude });
    if (!row) throw notFound('request');
    return adminRequest(row, files, canSeeCriminal);
  }

  app.get(
    '/license-requests',
    {
      preHandler: requests,
      schema: {
        tags: ['admin'],
        querystring: listQuery.extend({
          type: z.enum(['NEW', 'RENEWAL', 'CONVERSION']).optional(),
          category: z.enum(['A', 'B']).optional(),
          status: z
            .enum(['UNDER_REVIEW', 'REJECTED', 'EYE_EXAM_SCHEDULED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED', 'DRIVING_EXAM_FAILED', 'AWAITING_ISSUANCE', 'ISSUED', 'ACTIVATED'])
            .optional(),
          from: isoDateParam.optional(),
          to: isoDateParam.optional(),
        }),
      },
    },
    async (request) => {
      const q = request.query;
      const canSeeCriminal = principalOf(request).permissions.has('view_criminal_check');
      const where: Prisma.LicenseRequestWhereInput = {
        ...(q.type ? { type: q.type } : {}),
        ...(q.category ? { category: q.category } : {}),
        ...(q.status ? { status: q.status } : {}),
        ...(q.from || q.to ? { createdAt: businessRange(q.from ?? '2000-01-01', q.to ?? '2999-12-31') } : {}),
        ...(q.search
          ? {
              OR: [
                { requestNo: { contains: q.search } },
                { citizen: { fullName: { contains: q.search } } },
                { citizen: { nationalId: { contains: q.search } } },
              ],
            }
          : {}),
      };
      const orderBy = orderFor<Prisma.LicenseRequestOrderByWithRelationInput>(
        q,
        {
          name: (d) => ({ citizen: { fullName: d } }),
          requestNo: (d) => ({ requestNo: d }),
          status: (d) => ({ status: d }),
          type: (d) => ({ type: d }),
          category: (d) => ({ category: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { field: 'createdAt', dir: 'desc' },
      );
      const [rows, total] = await Promise.all([
        db.licenseRequest.findMany({ where, orderBy, include: requestInclude, ...pageArgs(q) }),
        db.licenseRequest.count({ where }),
      ]);
      return pageOf(rows.map((r) => adminRequest(r, files, canSeeCriminal)), total, q);
    },
  );

  app.get('/license-requests/:id', { preHandler: requests, schema: { tags: ['admin'], params: idParam } }, async (request) =>
    loadRequest(request.params.id, principalOf(request).permissions.has('view_criminal_check')),
  );

  app.post(
    '/license-requests/:id/criminal-review',
    {
      preHandler: [requests, requirePermission('view_criminal_check')],
      schema: {
        tags: ['admin'],
        summary: 'Record the criminal-record check (HAS_RECORD requires a note)',
        params: idParam,
        body: z.object({ result: z.enum(['CLEAR', 'HAS_RECORD']), note: z.string().trim().max(1000).optional() }),
      },
    },
    async (request) => {
      const staff = principalOf(request).staff;
      const { result } = request.body;
      const note = request.body.note || undefined;
      if (result === 'HAS_RECORD' && !note) throw new AppError('VALIDATION', 'invalid input', undefined, { note: 'required when there is a record' });
      await db.$transaction(async (tx) => {
        const r = await tx.licenseRequest.findUnique({ where: { id: request.params.id } });
        if (!r) throw notFound('request');
        if (r.status !== 'UNDER_REVIEW') throw conflict('NOT_UNDER_REVIEW');
        if (r.type === 'CONVERSION') throw conflict('NO_CRIMINAL_CHECK_FOR_CONVERSION');
        await tx.criminalReview.upsert({
          where: { requestId: r.id },
          create: { requestId: r.id, result, note: note ?? null, reviewedById: staff.id },
          update: { result, note: note ?? null, reviewedById: staff.id, reviewedAt: new Date() },
        });
        await audit(tx, staff.id, 'request.criminal_review', 'LicenseRequest', r.id, { result });
      });
      return loadRequest(request.params.id, true);
    },
  );

  async function requireReviewable(tx: Prisma.TransactionClient, id: string, type: 'NEW' | 'RENEWAL' | 'CONVERSION') {
    const r = await tx.licenseRequest.findUnique({ where: { id }, include: { criminalReview: true } });
    if (!r) throw notFound('request');
    if (r.status !== 'UNDER_REVIEW') throw conflict('NOT_UNDER_REVIEW');
    if (r.type !== type) throw conflict('WRONG_REQUEST_TYPE');
    if (type !== 'CONVERSION' && r.criminalReview?.result !== 'CLEAR') throw conflict('CRIMINAL_CHECK_NOT_CLEAR');
    return r;
  }

  app.post(
    '/license-requests/:id/approve-eye-exam',
    { preHandler: requests, schema: { tags: ['admin'], summary: 'Approve a NEW request and book its eye exam', params: idParam, body: z.object({ slotId: z.string().max(64) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const r = await requireReviewable(tx, request.params.id, 'NEW');
        const slot = await tx.examSlot.findUnique({ where: { id: request.body.slotId } });
        if (!slot) throw notFound('slot');
        if (slot.type !== 'EYE' || dateToIso(slot.date) < todayIso()) throw conflict('SLOT_NOT_ELIGIBLE');
        const booked = await bookSlot(tx, r.id, slot.id, 'EYE');
        await transition(tx, r.id, ['UNDER_REVIEW'], 'EYE_EXAM_SCHEDULED', actorOf(staff));
        await notifyCitizen(tx, r.citizenId, 'exams', messages.eyeExamScheduled(r.id, r.requestNo, displayDate(booked.date)));
        await audit(tx, staff.id, 'request.approve_new', 'LicenseRequest', r.id, { slotId: slot.id });
      });
      return loadRequest(request.params.id, principalOf(request).permissions.has('view_criminal_check'));
    },
  );

  app.post('/license-requests/:id/approve-renewal', { preHandler: requests, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const staff = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const r = await requireReviewable(tx, request.params.id, 'RENEWAL');
      await transition(tx, r.id, ['UNDER_REVIEW'], 'ISSUED', actorOf(staff));
      await issueDocument(tx, r.id, todayIso(), 'RENEWAL');
      await notifyCitizen(tx, r.citizenId, 'requests', messages.licenseIssued());
      await audit(tx, staff.id, 'request.approve_renewal', 'LicenseRequest', r.id);
    });
    return loadRequest(request.params.id, principalOf(request).permissions.has('view_criminal_check'));
  });

  app.post('/license-requests/:id/activate-conversion', { preHandler: requests, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const staff = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const r = await requireReviewable(tx, request.params.id, 'CONVERSION');
      await transition(tx, r.id, ['UNDER_REVIEW'], 'ACTIVATED', actorOf(staff));
      await issueDocument(tx, r.id, todayIso(), 'CONVERSION');
      await notifyCitizen(tx, r.citizenId, 'requests', messages.licenseActivated());
      await audit(tx, staff.id, 'request.activate_conversion', 'LicenseRequest', r.id);
    });
    return loadRequest(request.params.id, principalOf(request).permissions.has('view_criminal_check'));
  });

  app.post(
    '/license-requests/:id/reject',
    { preHandler: requests, schema: { tags: ['admin'], params: idParam, body: z.object({ reason: z.string().trim().min(1).max(500) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const r = await tx.licenseRequest.findUnique({ where: { id: request.params.id } });
        if (!r) throw notFound('request');
        await transition(tx, r.id, ['UNDER_REVIEW'], 'REJECTED', actorOf(staff), { rejectionReason: request.body.reason }, request.body.reason);
        await notifyCitizen(tx, r.citizenId, 'requests', messages.requestRejected(r.id, r.requestNo));
        await audit(tx, staff.id, 'request.reject', 'LicenseRequest', r.id, { reason: request.body.reason });
      });
      return loadRequest(request.params.id, principalOf(request).permissions.has('view_criminal_check'));
    },
  );

  /* ------------------------------------------------------------------ exams */

  const exams = requirePermission('manage_exams');
  const slotOrder: Prisma.ExamSlotOrderByWithRelationInput[] = [{ date: 'asc' }, { time: 'asc' }];

  app.get(
    '/exam-slots',
    { preHandler: exams, schema: { tags: ['admin'], querystring: z.object({ from: isoDateParam, to: isoDateParam }) } },
    async (request) => {
      const rows = await db.examSlot.findMany({ where: { date: { gte: isoToDate(request.query.from), lte: isoToDate(request.query.to) } }, orderBy: slotOrder });
      return rows.map(examSlot);
    },
  );

  app.get('/exam-centers', { preHandler: requirePermission('manage_exams', 'manage_license_requests'), schema: { tags: ['admin'] } }, async () =>
    (await db.center.findMany({ orderBy: { name: 'asc' } })).map((c) => c.name),
  );

  // Also used by licence officers when approving a NEW request with an eye-exam slot.
  app.get(
    '/exam-slots/available',
    {
      preHandler: requirePermission('manage_exams', 'manage_license_requests'),
      schema: { tags: ['admin'], querystring: z.object({ type: z.enum(['EYE', 'DRIVING']), from: isoDateParam }) },
    },
    async (request) => {
      const today = todayIso();
      const start = request.query.from > today ? request.query.from : today;
      const rows = await db.$queryRaw<{ id: string }[]>`
        SELECT id FROM ExamSlot WHERE type = ${request.query.type} AND date >= ${start} AND booked < capacity
        ORDER BY date, time LIMIT 30`;
      const slots = await db.examSlot.findMany({ where: { id: { in: rows.map((r) => r.id) } }, orderBy: slotOrder });
      return slots.map(examSlot);
    },
  );

  app.post(
    '/exam-slots',
    {
      preHandler: exams,
      schema: {
        tags: ['admin'],
        body: z.object({
          type: z.enum(['EYE', 'DRIVING']),
          date: isoDateParam,
          time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
          center: z.string().trim().min(2).max(120),
          capacity: z.number().int().min(1).max(500),
        }),
      },
    },
    async (request, reply) => {
      const b = request.body;
      if (b.date < todayIso()) throw new AppError('VALIDATION', 'invalid input', undefined, { date: 'in the past' });
      const slot = await db.$transaction(async (tx) => {
        const s = await tx.examSlot.create({ data: { ...b, date: isoToDate(b.date) } });
        await tx.center.upsert({ where: { name: b.center }, create: { name: b.center }, update: {} });
        await audit(tx, principalOf(request).staff.id, 'exam_slot.create', 'ExamSlot', s.id);
        return s;
      });
      return reply.status(201).send(examSlot(slot));
    },
  );

  app.get('/exams/awaiting-slot', { preHandler: exams, schema: { tags: ['admin'], summary: 'Requests waiting for the exam officer to pick a slot' } }, async () => {
    const rows = await db.licenseRequest.findMany({
      where: { pendingExamType: { not: null } },
      include: { citizen: true, bookings: { select: { type: true, cancelledAt: true }, orderBy: { createdAt: 'asc' } } },
      orderBy: { retryAvailableFrom: 'asc' },
    });
    const today = todayIso();
    return rows
      .map((r) => ({
        requestId: r.id,
        requestNo: r.requestNo,
        category: r.category,
        examType: r.pendingExamType ?? 'EYE',
        citizenName: { first: r.citizen.firstName, father: r.citizen.fatherName, grandfather: r.citizen.grandfatherName, family: r.citizen.familyName },
        availableFrom: r.retryAvailableFrom ? dateToIso(r.retryAvailableFrom) : today,
        isRetake: r.status === 'EYE_EXAM_FAILED' || r.status === 'DRIVING_EXAM_FAILED',
        // The citizen cancelled the last appointment of this type.
        isPostponed: Boolean(r.bookings.filter((b) => b.type === r.pendingExamType).at(-1)?.cancelledAt),
      }))
      .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom));
  });

  app.get('/exams/pending-results', { preHandler: exams, schema: { tags: ['admin'], summary: 'Held exams without a recorded result' } }, async () => {
    const rows = await db.examBooking.findMany({
      where: {
        result: null,
        cancelledAt: null,
        slot: { date: { lte: isoToDate(todayIso()) } },
        request: { status: { in: ['EYE_EXAM_SCHEDULED', 'DRIVING_EXAM_SCHEDULED'] } },
      },
      include: { slot: true, request: { include: { citizen: true } } },
      orderBy: [{ slot: { date: 'asc' } }, { slot: { time: 'asc' } }],
    });
    // Only the current booking of each type counts (older ones were superseded by a retake).
    const latest = await db.examBooking.groupBy({ by: ['requestId', 'type'], where: { requestId: { in: rows.map((r) => r.requestId) }, cancelledAt: null }, _max: { createdAt: true } });
    const isLatest = (b: (typeof rows)[number]) =>
      latest.some((l) => l.requestId === b.requestId && l.type === b.type && l._max.createdAt?.getTime() === b.createdAt.getTime());
    return rows.filter(isLatest).map((b) => ({
      booking: {
        id: b.id,
        requestId: b.requestId,
        slotId: b.slotId,
        type: b.type,
        date: dateToIso(b.slot.date),
        time: b.slot.time,
        center: b.slot.center,
      },
      request: { id: b.request.id, requestNo: b.request.requestNo, category: b.request.category, type: b.request.type },
      citizenName: {
        first: b.request.citizen.firstName,
        father: b.request.citizen.fatherName,
        grandfather: b.request.citizen.grandfatherName,
        family: b.request.citizen.familyName,
      },
    }));
  });

  app.post(
    '/exams/assign',
    { preHandler: exams, schema: { tags: ['admin'], summary: 'Book a slot for a request waiting for one (retake, or driving exam after a full week)', body: z.object({ requestId: z.string().max(64), slotId: z.string().max(64) }) } },
    async (request, reply) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const r = await tx.licenseRequest.findUnique({ where: { id: request.body.requestId } });
        if (!r) throw notFound('request');
        const slot = await tx.examSlot.findUnique({ where: { id: request.body.slotId } });
        if (!slot) throw notFound('slot');
        if (!r.pendingExamType || r.pendingExamType !== slot.type) throw conflict('NOT_WAITING_FOR_THIS_EXAM');
        const slotIso = dateToIso(slot.date);
        if (slotIso < todayIso() || (r.retryAvailableFrom && slotIso < dateToIso(r.retryAvailableFrom))) throw conflict('SLOT_TOO_EARLY');
        const booked = await bookSlot(tx, r.id, slot.id, slot.type);
        if (slot.type === 'EYE') {
          // From a failed attempt, or a postponed appointment (status stays EYE_EXAM_SCHEDULED).
          await transition(tx, r.id, ['EYE_EXAM_FAILED', 'EYE_EXAM_SCHEDULED'], 'EYE_EXAM_SCHEDULED', actorOf(staff));
          await notifyCitizen(tx, r.citizenId, 'exams', messages.eyeExamScheduled(r.id, r.requestNo, displayDate(booked.date)));
        } else {
          await transition(tx, r.id, ['EYE_EXAM_SCHEDULED', 'DRIVING_EXAM_FAILED', 'DRIVING_EXAM_SCHEDULED'], 'DRIVING_EXAM_SCHEDULED', actorOf(staff));
          await notifyCitizen(tx, r.citizenId, 'exams', messages.drivingExamScheduled(r.id, r.requestNo, displayDate(booked.date)));
        }
        await audit(tx, staff.id, 'exam.assign', 'LicenseRequest', r.id, { slotId: slot.id });
      });
      return reply.status(204).send();
    },
  );

  app.post(
    '/exam-bookings/:id/result',
    { preHandler: exams, schema: { tags: ['admin'], params: idParam, body: z.object({ result: z.enum(['PASS', 'FAIL', 'ABSENT']) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      return db.$transaction(async (tx) => {
        const outcome = await recordResult(tx, request.params.id, request.body.result, actorOf(staff));
        await audit(tx, staff.id, 'exam.result', 'ExamBooking', request.params.id, { result: request.body.result, outcome: outcome.kind });
        return outcome;
      });
    },
  );

  /* --------------------------------------------------- issuance & documents */

  app.get(
    '/issuance/awaiting',
    { preHandler: requirePermission('manage_issuance'), schema: { tags: ['admin'], querystring: listQuery.extend({ category: z.enum(['A', 'B']).optional() }) } },
    async (request) => {
      const q = request.query;
      const where: Prisma.LicenseRequestWhereInput = {
        status: 'AWAITING_ISSUANCE',
        ...(q.category ? { category: q.category } : {}),
        ...(q.search
          ? { OR: [{ requestNo: { contains: q.search } }, { citizen: { fullName: { contains: q.search } } }, { citizen: { nationalId: { contains: q.search } } }] }
          : {}),
      };
      const orderBy = orderFor<Prisma.LicenseRequestOrderByWithRelationInput>(
        q,
        { requestNo: (d) => ({ requestNo: d }), name: (d) => ({ citizen: { fullName: d } }), scheduledIssueDate: (d) => ({ scheduledIssueDate: d }) },
        { field: 'scheduledIssueDate', dir: 'asc' },
      );
      const [rows, total] = await Promise.all([
        db.licenseRequest.findMany({ where, orderBy, include: { citizen: true, bookings: { where: { type: 'DRIVING', result: 'PASS' }, include: { slot: true } } }, ...pageArgs(q) }),
        db.licenseRequest.count({ where }),
      ]);
      return pageOf(
        rows.map((r) => ({
          requestId: r.id,
          requestNo: r.requestNo,
          category: r.category,
          citizenName: { first: r.citizen.firstName, father: r.citizen.fatherName, grandfather: r.citizen.grandfatherName, family: r.citizen.familyName },
          nationalId: r.citizen.nationalId,
          drivingPassedAt: r.bookings[0] ? dateToIso(r.bookings[0].slot.date) : '',
          scheduledIssueDate: r.scheduledIssueDate ? dateToIso(r.scheduledIssueDate) : '',
        })),
        total,
        q,
      );
    },
  );

  const documents = requirePermission('manage_issuance', 'suspend_documents');

  app.get(
    '/documents',
    {
      preHandler: documents,
      schema: {
        tags: ['admin'],
        querystring: listQuery.extend({
          status: z.enum(['ACTIVE', 'EXPIRED', 'REPLACED', 'SUSPENDED']).optional(),
          source: z.enum(['NEW', 'RENEWAL', 'CONVERSION']).optional(),
          category: z.enum(['A', 'B']).optional(),
        }),
      },
    },
    async (request) => {
      const q = request.query;
      const where: Prisma.LicenseDocumentWhereInput = {
        ...(q.status ? { status: q.status } : {}),
        ...(q.source ? { source: q.source } : {}),
        ...(q.category ? { category: q.category } : {}),
        ...(q.search
          ? { OR: [{ licenseNo: { contains: q.search } }, { citizen: { nationalId: { contains: q.search } } }, { citizen: { fullName: { contains: q.search } } }] }
          : {}),
      };
      const orderBy = orderFor<Prisma.LicenseDocumentOrderByWithRelationInput>(
        q,
        {
          licenseNo: (d) => ({ licenseNo: d }),
          name: (d) => ({ citizen: { fullName: d } }),
          expiryDate: (d) => ({ expiryDate: d }),
          issueDate: (d) => ({ issueDate: d }),
        },
        { field: 'issueDate', dir: 'desc' },
      );
      const [rows, total] = await Promise.all([
        db.licenseDocument.findMany({ where, orderBy, include: documentInclude, ...pageArgs(q) }),
        db.licenseDocument.count({ where }),
      ]);
      return pageOf(rows.map((d) => adminDocument(d, files, config.QR_SECRET)), total, q);
    },
  );

  app.get('/documents/:id', { preHandler: documents, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const d = await db.licenseDocument.findUnique({ where: { id: request.params.id }, include: documentInclude });
    if (!d) throw notFound('document');
    return adminDocument(d, files, config.QR_SECRET);
  });

  app.post(
    '/documents/:id/suspend',
    { preHandler: requirePermission('suspend_documents'), schema: { tags: ['admin'], params: idParam, body: z.object({ reason: z.string().trim().min(1).max(500) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const d = await tx.licenseDocument.findUnique({ where: { id: request.params.id } });
        if (!d) throw notFound('document');
        const { count } = await tx.licenseDocument.updateMany({
          where: { id: d.id, status: 'ACTIVE' },
          data: { status: 'SUSPENDED', suspensionReason: request.body.reason },
        });
        if (count !== 1) throw conflict('DOCUMENT_NOT_ACTIVE');
        await notifyCitizen(tx, d.citizenId, 'requests', messages.licenseSuspended());
        await audit(tx, staff.id, 'document.suspend', 'LicenseDocument', d.id, { reason: request.body.reason });
      });
      const d = await db.licenseDocument.findUniqueOrThrow({ where: { id: request.params.id }, include: documentInclude });
      return adminDocument(d, files, config.QR_SECRET);
    },
  );
};
