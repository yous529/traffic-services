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
import { hmac, joinName, nameOfCitizen, randomDigits, safeEqual, sha256Hex } from '../../lib/util.js';
import { clock, dateToIso, isIsoDate, isoToDate, todayIso } from '../../lib/dates.js';
import { correctionDto } from '../admin/corrections.js';
import { nameSchema, nationalIdSchema, phoneSchema } from './auth.js';
import { insideTripoli, tripoliLabel } from '../../lib/tripoli.js';
import { alertNoUnit, autoAssign } from '../../services/dispatch.js';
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

  /* ------------------------------------------------- phone & data corrections */

  const phoneOtpHash = (phone: string, code: string) => hmac(config.JWT_SECRET, `phone-change:${phone}:${code}`, 43);

  app.post(
    '/me/phone/request',
    {
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Change phone, step 1: current password + new number → a code is sent to the new number',
        body: z.object({ newPhone: phoneSchema, password: z.string().min(1).max(128) }),
      },
    },
    async (request, reply) => {
      const citizen = me(request);
      const { newPhone, password } = request.body;
      if (!(await checkPassword(password, citizen.passwordHash))) throw new AppError('WRONG_PASSWORD', 'current password is wrong');
      if (newPhone === citizen.phone) throw new AppError('VALIDATION', 'invalid input', undefined, { newPhone: 'same as the current number' });
      const taken = await db.citizen.count({ where: { phone: newPhone, status: { not: 'REJECTED' }, id: { not: citizen.id } } });
      if (taken) throw conflict('DUPLICATE_PHONE');
      const code = config.OTP_DEV_CODE ?? randomDigits(6);
      await db.otpCode.create({ data: { phone: newPhone, codeHash: phoneOtpHash(newPhone, code), expiresAt: new Date(clock.now().getTime() + 5 * 60_000) } });
      request.log.info({ citizenId: citizen.id, phoneSuffix: newPhone.slice(-3) }, 'phone change code issued');
      return reply.status(204).send();
    },
  );

  app.post(
    '/me/phone/confirm',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: { tags: ['citizen'], summary: 'Change phone, step 2: the code sent to the new number', body: z.object({ newPhone: phoneSchema, code: z.string().regex(/^\d{6}$/) }) },
    },
    async (request) => {
      const citizen = me(request);
      const { newPhone, code } = request.body;
      const otp = await db.otpCode.findFirst({ where: { phone: newPhone, consumedAt: null, expiresAt: { gt: clock.now() } }, orderBy: { createdAt: 'desc' } });
      if (!otp || otp.attempts >= 5) throw new AppError('WRONG_CODE', 'wrong or expired code');
      if (!safeEqual(otp.codeHash, phoneOtpHash(newPhone, code))) {
        await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
        throw new AppError('WRONG_CODE', 'wrong or expired code');
      }
      const updated = await db.$transaction(async (tx) => {
        await tx.otpCode.update({ where: { id: otp.id }, data: { consumedAt: clock.now() } });
        // Another live account with this number makes the unique index refuse it (409).
        return tx.citizen.update({ where: { id: citizen.id }, data: { phone: newPhone } });
      });
      return citizenProfile(updated);
    },
  );

  app.get('/me/corrections', { schema: { tags: ['citizen'], summary: 'My data-correction requests' } }, async (request) => {
    const rows = await db.profileCorrection.findMany({
      where: { citizenId: me(request).id },
      include: { citizen: true, reviewedBy: { select: { fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(correctionDto);
  });

  app.post(
    '/me/corrections',
    {
      config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
      schema: {
        tags: ['citizen'],
        summary: 'Ask to correct name, national number or birth date (reviewed by the administration)',
        body: z.object({
          name: nameSchema.optional(),
          nationalId: nationalIdSchema.optional(),
          birthDate: z.string().refine(isIsoDate, 'expected YYYY-MM-DD').optional(),
          reason: z.string().trim().min(5).max(500),
        }),
      },
    },
    async (request, reply) => {
      const citizen = me(request);
      const b = request.body;
      const current = nameOfCitizen(citizen);
      const nameChanged = b.name && joinName(b.name) !== joinName(current);
      const idChanged = b.nationalId && b.nationalId !== citizen.nationalId;
      const birthChanged = b.birthDate && b.birthDate !== dateToIso(citizen.birthDate);
      if (!nameChanged && !idChanged && !birthChanged) throw new AppError('VALIDATION', 'nothing to change', undefined, { _: 'no field differs from the current data' });
      if (b.birthDate && b.birthDate >= todayIso()) throw new AppError('VALIDATION', 'invalid input', undefined, { birthDate: 'must be in the past' });
      const pending = await db.profileCorrection.count({ where: { citizenId: citizen.id, status: 'PENDING' } });
      if (pending) throw conflict('CORRECTION_ALREADY_PENDING');
      const created = await db.$transaction(async (tx) => {
        const c = await tx.profileCorrection.create({
          data: {
            citizenId: citizen.id,
            ...(nameChanged && b.name
              ? { firstName: b.name.first, fatherName: b.name.father, grandfatherName: b.name.grandfather, familyName: b.name.family }
              : {}),
            ...(idChanged ? { nationalId: b.nationalId } : {}),
            ...(birthChanged && b.birthDate ? { birthDate: isoToDate(b.birthDate) } : {}),
            reason: b.reason,
          },
          include: { citizen: true, reviewedBy: { select: { fullName: true } } },
        });
        await notifyStaffWith(tx, 'manage_accounts', messages.staffNewCorrection(`${current.first} ${current.family}`));
        return c;
      });
      return reply.status(201).send(correctionDto(created));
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
      if (!insideTripoli(b.lat, b.lng)) {
        throw new AppError('VALIDATION', 'outside the service area', { reason: 'OUTSIDE_SERVICE_AREA' }, { location: 'outside Tripoli' });
      }
      const incident = await db.$transaction(async (tx) => {
        const created = await tx.incident.create({
          data: {
            incidentNo: await nextNumber(tx, 'incident'),
            reporterId: citizen.id,
            description: b.description,
            hasInjuries: b.hasInjuries,
            lat: b.lat,
            lng: b.lng,
            locationLabel: tripoliLabel(b.lat, b.lng),
            photos: { create: [...new Set(b.photoIds)].map((uploadId) => ({ uploadId })) },
          },
        });
        // Automatic dispatch: the best available unit gets it at once; the operator can reassign with a reason.
        const unitName = await autoAssign(tx, created.id);
        if (unitName) await notifyStaffWith(tx, 'manage_incidents', messages.staffNewIncident(created.id, created.incidentNo, created.locationLabel));
        else await alertNoUnit(tx, created.id, created.incidentNo);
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
