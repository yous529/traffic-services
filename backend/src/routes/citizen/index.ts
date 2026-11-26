import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { citizenGuard } from '../../context.js';
import { citizenAuthRoutes } from './auth.js';
import { citizenRecordRoutes } from './records.js';
import { citizenRequestRoutes } from './requests.js';

/** `/api/v1/citizen/*` — sign-in routes are open; everything else needs a citizen token. */
export const citizenRoutes: FastifyPluginAsyncZod = async (app) => {
  await app.register(citizenAuthRoutes);
  await app.register(async (secured) => {
    secured.addHook('onRequest', citizenGuard(app.ctx));
    await secured.register(citizenRequestRoutes);
    await secured.register(citizenRecordRoutes);
  });
};
