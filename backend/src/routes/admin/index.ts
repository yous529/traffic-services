import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, staffGuard } from '../../context.js';
import { staffUser } from '../../dto.js';
import { AppError } from '../../lib/errors.js';
import { burnPasswordCheck, checkPassword } from '../../lib/passwords.js';
import { adminCollectionsRoutes } from './collections.js';
import { adminCorrectionsRoutes } from './corrections.js';
import { adminLicensingRoutes } from './licensing.js';
import { adminOperationsRoutes } from './operations.js';
import { adminPeopleRoutes } from './people.js';
import { adminSystemRoutes } from './system.js';

/** `/api/v1/admin/*` — staff sign-in is open; every other route needs a staff token plus a permission. */
export const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, tokens } = app.ctx;

  app.post(
    '/auth/login',
    {
      config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
      schema: { tags: ['admin'], summary: 'Staff sign-in', body: z.object({ username: z.string().trim().min(1).max(60), password: z.string().min(1).max(128) }) },
    },
    async (request) => {
      const staff = await db.staff.findUnique({ where: { username: request.body.username } });
      if (!staff) {
        await burnPasswordCheck(request.body.password);
        throw new AppError('INVALID_CREDENTIALS');
      }
      if (!(await checkPassword(request.body.password, staff.passwordHash))) throw new AppError('INVALID_CREDENTIALS');
      if (staff.status !== 'ACTIVE') throw new AppError('ACCOUNT_SUSPENDED');
      const permissions = (await db.rolePermission.findMany({ where: { role: staff.role }, select: { permission: true } })).map((p) => p.permission);
      if (permissions.length === 0) throw new AppError('NO_ACCESS');
      const token = await tokens.sign('staff', { sub: staff.id, ver: staff.sessionVersion });
      return { token, user: staffUser(staff), permissions };
    },
  );

  app.post('/auth/logout', { schema: { tags: ['admin'] } }, async (_request, reply) => reply.status(204).send());

  await app.register(async (secured) => {
    secured.addHook('onRequest', staffGuard(app.ctx));

    secured.get('/auth/session', { schema: { tags: ['admin'], summary: 'Current session with permissions recomputed from the matrix' } }, async (request) => {
      const p = principalOf(request);
      return { token: p.token, user: staffUser(p.staff), permissions: [...p.permissions] };
    });

    await secured.register(adminPeopleRoutes);
    await secured.register(adminLicensingRoutes);
    await secured.register(adminOperationsRoutes);
    await secured.register(adminSystemRoutes);
    await secured.register(adminCollectionsRoutes);
    await secured.register(adminCorrectionsRoutes);
  });
};
