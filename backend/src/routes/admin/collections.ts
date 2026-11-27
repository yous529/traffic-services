import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import { clock } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { money, nameOfCitizen } from '../../lib/util.js';
import { settingsOf } from '../../services/licensing.js';
import { audit } from '../../services/notify.js';

const idParam = z.object({ id: z.string().max(64) });
export const NON_PAYMENT_REASON = 'عدم سداد مخالفات تجاوزت مهلة السداد';

/**
 * Collections: citizens whose unpaid violations are older than the grace period
 * (Settings.paymentGraceDays), and suspension of their account for non-payment.
 */
export const adminCollectionsRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.ctx;
  const collections = requirePermission('manage_collections');

  app.get('/collections/overdue', { preHandler: collections, schema: { tags: ['admin'], summary: 'Citizens with overdue unpaid violations' } }, async () => {
    const settings = await settingsOf(db);
    const cutoff = new Date(clock.now().getTime() - settings.paymentGraceDays * 86_400_000);
    const groups = await db.violation.groupBy({
      by: ['citizenId'],
      where: { status: 'UNPAID', at: { lt: cutoff }, citizenId: { not: null } },
      _count: { _all: true },
      _sum: { amount: true },
      _min: { at: true },
    });
    const citizens = await db.citizen.findMany({ where: { id: { in: groups.map((g) => g.citizenId as string) } } });
    return {
      graceDays: settings.paymentGraceDays,
      items: groups
        .map((g) => {
          const c = citizens.find((x) => x.id === g.citizenId);
          if (!c) return null;
          return {
            citizenId: c.id,
            name: nameOfCitizen(c),
            nationalId: c.nationalId,
            phone: c.phone,
            overdueCount: g._count._all,
            overdueAmount: money(g._sum.amount ?? 0),
            oldestAt: g._min.at?.toISOString() ?? '',
            accountStatus: c.status,
            suspensionReason: c.suspensionReason ?? undefined,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .sort((a, b) => b.overdueAmount - a.overdueAmount),
    };
  });

  app.post(
    '/collections/:id/suspend',
    { preHandler: collections, schema: { tags: ['admin'], summary: 'Suspend a citizen account for non-payment', params: idParam, body: z.object({ note: z.string().trim().max(300).optional() }) } },
    async (request, reply) => {
      const staff = principalOf(request).staff;
      const settings = await settingsOf(db);
      const cutoff = new Date(clock.now().getTime() - settings.paymentGraceDays * 86_400_000);
      await db.$transaction(async (tx) => {
        const c = await tx.citizen.findUnique({ where: { id: request.params.id } });
        if (!c) throw notFound('account');
        const overdue = await tx.violation.count({ where: { citizenId: c.id, status: 'UNPAID', at: { lt: cutoff } } });
        if (overdue === 0) throw conflict('NO_OVERDUE_VIOLATIONS');
        const reason = request.body.note ? `${NON_PAYMENT_REASON} — ${request.body.note}` : NON_PAYMENT_REASON;
        const { count } = await tx.citizen.updateMany({
          where: { id: c.id, status: 'ACTIVE' },
          data: { status: 'SUSPENDED', suspensionReason: reason, suspendedAt: clock.now(), sessionVersion: { increment: 1 } },
        });
        if (count !== 1) throw conflict('ACCOUNT_NOT_ACTIVE');
        await audit(tx, staff.id, 'collections.suspend', 'Citizen', c.id, { overdue });
      });
      return reply.status(204).send();
    },
  );

  app.post('/collections/:id/reinstate', { preHandler: collections, schema: { tags: ['admin'], summary: 'Lift a suspension', params: idParam } }, async (request, reply) => {
    const staff = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const exists = await tx.citizen.count({ where: { id: request.params.id } });
      if (!exists) throw notFound('account');
      const { count } = await tx.citizen.updateMany({
        where: { id: request.params.id, status: 'SUSPENDED' },
        data: { status: 'ACTIVE', suspensionReason: null, suspendedAt: null },
      });
      if (count !== 1) throw conflict('ACCOUNT_NOT_SUSPENDED');
      await audit(tx, staff.id, 'collections.reinstate', 'Citizen', request.params.id);
    });
    return reply.status(204).send();
  });
};
