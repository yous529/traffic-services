import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { appSettings, publicLaw } from '../dto.js';
import { notFound } from '../lib/errors.js';
import { settingsOf } from '../services/licensing.js';

/** Reference data shared by the citizen and officer apps (no account needed). */
export const publicRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.ctx;

  app.get('/settings', { schema: { tags: ['public'], summary: 'Public app settings (numbers, age limits, validity periods)' } }, async () =>
    appSettings(await settingsOf(db)),
  );

  app.get(
    '/laws',
    {
      schema: {
        tags: ['public'],
        summary: 'Active traffic-law articles',
        querystring: z.object({ query: z.string().trim().max(100).optional(), topic: z.string().max(40).optional() }),
      },
    },
    async (request) => {
      const { query, topic } = request.query;
      const number = query && /^\d+$/.test(query) ? Number(query) : undefined;
      const rows = await db.lawArticle.findMany({
        where: {
          active: true,
          ...(topic ? { topic } : {}),
          ...(query
            ? { OR: [{ title: { contains: query } }, { text: { contains: query } }, ...(number ? [{ number }] : [])] }
            : {}),
        },
        orderBy: { number: 'asc' },
      });
      return rows.map(publicLaw);
    },
  );

  app.get('/laws/topics', { schema: { tags: ['public'], summary: 'Law topics in use' } }, async () => {
    const rows = await db.lawArticle.findMany({ where: { active: true }, distinct: ['topic'], select: { topic: true }, orderBy: { number: 'asc' } });
    return rows.map((r) => r.topic);
  });

  app.get('/laws/:id', { schema: { tags: ['public'], params: z.object({ id: z.string().max(64) }) } }, async (request) => {
    const row = await db.lawArticle.findFirst({ where: { id: request.params.id, active: true } });
    if (!row) throw notFound('law');
    return publicLaw(row);
  });
};
