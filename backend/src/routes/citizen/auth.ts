import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { nextNumber } from '../../db.js';
import { citizenProfile } from '../../dto.js';
import { clock, isIsoDate, isoToDate, todayIso } from '../../lib/dates.js';
import { AppError, conflict } from '../../lib/errors.js';
import { burnPasswordCheck, checkPassword, hashPassword, passwordSchema } from '../../lib/passwords.js';
import { hmac, joinName, normalizeSpaces, randomDigits, randomToken, safeEqual, sha256Hex } from '../../lib/util.js';
import { messages, notifyStaffWith } from '../../services/notify.js';

const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60_000;
const OTP_TTL_MS = 5 * 60_000;
const OTP_MAX_TRIES = 5;
const RESET_TTL_MS = 15 * 60_000;

export const nationalIdSchema = z.string().trim().regex(/^[12]\d{11}$/, 'national id: 12 digits starting with 1 or 2');
export const phoneSchema = z.string().trim().regex(/^09\d{8}$/, 'phone: 10 digits starting with 09');
export const nameSchema = z.object({
  first: z.string().trim().min(2).max(40),
  father: z.string().trim().min(2).max(40),
  grandfather: z.string().trim().min(2).max(40),
  family: z.string().trim().min(2).max(40),
});
/** Tripoli areas (the system covers Tripoli only). */
export const CITIES = ['سوق الجمعة', 'أبو سليم', 'حي الأندلس', 'عين زارة', 'قصر بن غشير', 'خلة الفرجان'] as const;

const isPhone = (s: string) => /^09\d{8}$/.test(s);

export const citizenAuthRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, tokens, config } = app.ctx;
  const otpHash = (phone: string, code: string) => hmac(config.JWT_SECRET, `otp:${phone}:${code}`, 43);

  app.post(
    '/auth/login',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: {
        tags: ['citizen'],
        summary: 'Sign in with the four-part name or phone number',
        description:
          'Outcomes: 200 {token, profile}; 401 INVALID_CREDENTIALS {details.attemptsLeft}; 429 LOCKED {details.until}; ' +
          '409 PHONE_REQUIRED (name matches several accounts); 403 ACCOUNT_PENDING {details.requestNo} / ACCOUNT_REJECTED {details.reason} / ACCOUNT_SUSPENDED.',
        body: z.object({ identifier: z.string().min(1).max(160), password: z.string().min(1).max(128), phone: z.string().max(20).optional() }),
      },
    },
    async (request) => {
      const id = normalizeSpaces(request.body.identifier);
      const phone = request.body.phone?.trim();
      let matches = await db.citizen.findMany({ where: isPhone(id) ? { phone: id } : { fullName: id }, orderBy: { createdAt: 'desc' } });
      // The same phone may exist on an old rejected request: prefer the live account.
      if (isPhone(id) && matches.length > 1) matches = [matches.find((c) => c.status !== 'REJECTED') ?? matches[0]!];
      if (matches.length > 1) {
        if (!phone) throw new AppError('PHONE_REQUIRED', 'several accounts share this name');
        matches = matches.filter((c) => c.phone === phone);
      }
      const account = matches.length === 1 ? matches[0] : undefined;
      if (!account) {
        await burnPasswordCheck(request.body.password);
        throw new AppError('INVALID_CREDENTIALS', 'invalid credentials', { attemptsLeft: MAX_ATTEMPTS - 1 });
      }
      const now = clock.now();
      if (account.lockedUntil && account.lockedUntil > now) {
        throw new AppError('LOCKED', 'too many attempts', { until: account.lockedUntil.toISOString() });
      }
      if (!(await checkPassword(request.body.password, account.passwordHash))) {
        const failed = account.failedLogins + 1;
        if (failed >= MAX_ATTEMPTS) {
          const until = new Date(now.getTime() + LOCK_MS);
          await db.citizen.update({ where: { id: account.id }, data: { failedLogins: 0, lockedUntil: until } });
          request.log.warn({ citizenId: account.id }, 'citizen account locked after failed logins');
          throw new AppError('LOCKED', 'too many attempts', { until: until.toISOString() });
        }
        await db.citizen.update({ where: { id: account.id }, data: { failedLogins: failed } });
        throw new AppError('INVALID_CREDENTIALS', 'invalid credentials', { attemptsLeft: MAX_ATTEMPTS - failed });
      }
      if (account.failedLogins > 0 || account.lockedUntil) {
        await db.citizen.update({ where: { id: account.id }, data: { failedLogins: 0, lockedUntil: null } });
      }
      switch (account.status) {
        case 'PENDING':
          throw new AppError('ACCOUNT_PENDING', 'account awaiting approval', { requestNo: account.requestNo });
        case 'REJECTED':
          throw new AppError('ACCOUNT_REJECTED', 'account request rejected', { reason: account.rejectionReason ?? '' });
        case 'SUSPENDED':
          throw new AppError('ACCOUNT_SUSPENDED', 'account suspended', account.suspensionReason ? { reason: account.suspensionReason } : undefined);
        case 'ACTIVE':
          return { token: await tokens.sign('citizen', { sub: account.id, ver: account.sessionVersion }), profile: citizenProfile(account) };
      }
    },
  );

  app.post(
    '/auth/register',
    {
      config: { rateLimit: { max: 10, timeWindow: '10 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Create an account request (PENDING until the administration approves it)',
        body: z.object({
          name: nameSchema,
          nationalId: nationalIdSchema,
          phone: phoneSchema,
          birthDate: z.string().refine(isIsoDate, 'expected YYYY-MM-DD'),
          city: z.enum(CITIES),
          password: passwordSchema,
        }),
      },
    },
    async (request, reply) => {
      const b = request.body;
      if (b.birthDate >= todayIso()) throw new AppError('VALIDATION', 'invalid input', undefined, { birthDate: 'must be in the past' });
      const taken = await db.citizen.findFirst({
        where: { status: { not: 'REJECTED' }, OR: [{ nationalId: b.nationalId }, { phone: b.phone }] },
        select: { nationalId: true },
      });
      if (taken) throw conflict(taken.nationalId === b.nationalId ? 'DUPLICATE_NATIONAL_ID' : 'DUPLICATE_PHONE');
      const passwordHash = await hashPassword(b.password);
      const citizen = await db.$transaction(async (tx) => {
        const created = await tx.citizen.create({
          data: {
            requestNo: await nextNumber(tx, 'account'),
            firstName: b.name.first,
            fatherName: b.name.father,
            grandfatherName: b.name.grandfather,
            familyName: b.name.family,
            fullName: normalizeSpaces(joinName(b.name)),
            nationalId: b.nationalId,
            phone: b.phone,
            birthDate: isoToDate(b.birthDate),
            city: b.city,
            passwordHash,
          },
        });
        await notifyStaffWith(tx, 'manage_accounts', messages.staffNewAccount(created.id, `${b.name.first} ${b.name.family}`));
        return created;
      });
      return reply.status(201).send({ requestNo: citizen.requestNo });
    },
  );

  app.post(
    '/auth/password/otp',
    {
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
      schema: {
        tags: ['citizen'],
        summary: 'Send a password-reset code by SMS',
        description: 'Always 204, whether or not the phone is registered (no account enumeration).',
        body: z.object({ phone: phoneSchema }),
      },
    },
    async (request, reply) => {
      const { phone } = request.body;
      const account = await db.citizen.findFirst({ where: { phone, status: { not: 'REJECTED' } }, select: { id: true } });
      if (account) {
        const code = config.OTP_DEV_CODE ?? randomDigits(6);
        await db.otpCode.create({ data: { phone, codeHash: otpHash(phone, code), expiresAt: new Date(clock.now().getTime() + OTP_TTL_MS) } });
        // No SMS provider is in scope: the code is delivered out of band (fixed OTP_DEV_CODE in development).
        request.log.info({ phoneSuffix: phone.slice(-3), devCode: Boolean(config.OTP_DEV_CODE) }, 'password reset code issued');
      }
      return reply.status(204).send();
    },
  );

  app.post(
    '/auth/password/verify',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: { tags: ['citizen'], summary: 'Exchange the SMS code for a one-time reset token', body: z.object({ phone: phoneSchema, code: z.string().regex(/^\d{6}$/) }) },
    },
    async (request) => {
      const { phone, code } = request.body;
      const now = clock.now();
      const otp = await db.otpCode.findFirst({ where: { phone, consumedAt: null, expiresAt: { gt: now } }, orderBy: { createdAt: 'desc' } });
      if (!otp || otp.attempts >= OTP_MAX_TRIES) throw new AppError('WRONG_CODE', 'wrong or expired code');
      if (!safeEqual(otp.codeHash, otpHash(phone, code))) {
        await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
        throw new AppError('WRONG_CODE', 'wrong or expired code');
      }
      const account = await db.citizen.findFirst({ where: { phone, status: { not: 'REJECTED' } }, orderBy: { createdAt: 'desc' } });
      if (!account) throw new AppError('WRONG_CODE', 'wrong or expired code');
      const resetToken = randomToken();
      await db.$transaction([
        db.otpCode.update({ where: { id: otp.id }, data: { consumedAt: now } }),
        db.passwordResetToken.create({ data: { tokenHash: sha256Hex(resetToken), citizenId: account.id, expiresAt: new Date(now.getTime() + RESET_TTL_MS) } }),
      ]);
      return { resetToken };
    },
  );

  app.post(
    '/auth/password/reset',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: { tags: ['citizen'], summary: 'Set a new password with a reset token', body: z.object({ resetToken: z.string().min(20).max(100), newPassword: passwordSchema }) },
    },
    async (request, reply) => {
      const now = clock.now();
      const row = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256Hex(request.body.resetToken) } });
      if (!row || row.usedAt || row.expiresAt <= now) throw new AppError('UNAUTHORIZED', 'reset token invalid or expired');
      const passwordHash = await hashPassword(request.body.newPassword);
      await db.$transaction(async (tx) => {
        const { count } = await tx.passwordResetToken.updateMany({ where: { tokenHash: row.tokenHash, usedAt: null }, data: { usedAt: now } });
        if (count !== 1) throw new AppError('UNAUTHORIZED', 'reset token already used');
        await tx.citizen.update({
          where: { id: row.citizenId },
          data: { passwordHash, sessionVersion: { increment: 1 }, failedLogins: 0, lockedUntil: null },
        });
      });
      return reply.status(204).send();
    },
  );

  // Tokens are stateless; the app drops its copy. Kept for symmetry with the repository contract.
  app.post('/auth/logout', { schema: { tags: ['citizen'] } }, async (_request, reply) => reply.status(204).send());
};
