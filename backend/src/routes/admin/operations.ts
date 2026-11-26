import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import { adminIncident, adminPayment, adminViolation, incidentInclude, law, violationInclude } from '../../dto.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { businessRange } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { isoDateParam, listQuery, orderFor, pageArgs, pageOf } from '../../lib/paging.js';
import { money } from '../../lib/util.js';
import { audit } from '../../services/notify.js';

const idParam = z.object({ id: z.string().max(64) });
const dateRange = (from?: string, to?: string) => (from || to ? businessRange(from ?? '2000-01-01', to ?? '2999-12-31') : undefined);

const lawInput = z.object({
  number: z.number().int().min(1).max(9999),
  topic: z.string().trim().min(2).max(40),
  title: z.string().trim().min(3).max(200),
  text: z.string().trim().min(3).max(4000),
  fine: z.number().positive().max(1_000_000).multipleOf(0.001),
});

export const adminOperationsRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files } = app.ctx;

  /* ------------------------------------------------------------- violations */

  const finance = requirePermission('view_violations');

  app.get('/violations/summary', { preHandler: finance, schema: { tags: ['admin'] } }, async () => {
    const [count, due, collected] = await Promise.all([
      db.violation.count(),
      db.violation.aggregate({ where: { status: 'UNPAID' }, _sum: { amount: true } }),
      db.payment.aggregate({ _sum: { amount: true } }),
    ]);
    return { totalCount: count, dueAmount: money(due._sum.amount ?? 0), collectedAmount: money(collected._sum.amount ?? 0) };
  });

  app.get(
    '/violations',
    {
      preHandler: finance,
      schema: { tags: ['admin'], querystring: listQuery.extend({ status: z.enum(['UNPAID', 'PAID']).optional(), from: isoDateParam.optional(), to: isoDateParam.optional() }) },
    },
    async (request) => {
      const q = request.query;
      const at = dateRange(q.from, q.to);
      const where: Prisma.ViolationWhereInput = {
        ...(q.status ? { status: q.status } : {}),
        ...(at ? { at } : {}),
        ...(q.search
          ? {
              OR: [
                { violationNo: { contains: q.search } },
                { nationalId: { contains: q.search } },
                { plateNo: { contains: q.search } },
                { citizen: { fullName: { contains: q.search } } },
              ],
            }
          : {}),
      };
      const orderBy = orderFor<Prisma.ViolationOrderByWithRelationInput>(
        q,
        { amount: (d) => ({ amount: d }), violationNo: (d) => ({ violationNo: d }), article: (d) => ({ article: { number: d } }), at: (d) => ({ at: d }) },
        { field: 'at', dir: 'desc' },
      );
      const [rows, total] = await Promise.all([db.violation.findMany({ where, orderBy, include: violationInclude, ...pageArgs(q) }), db.violation.count({ where })]);
      return pageOf(rows.map(adminViolation), total, q);
    },
  );

  app.get(
    '/payments',
    { preHandler: finance, schema: { tags: ['admin'], querystring: listQuery.extend({ from: isoDateParam.optional(), to: isoDateParam.optional() }) } },
    async (request) => {
      const q = request.query;
      const paidAt = dateRange(q.from, q.to);
      const where: Prisma.PaymentWhereInput = {
        ...(paidAt ? { paidAt } : {}),
        ...(q.search
          ? {
              OR: [
                { receiptNo: { contains: q.search } },
                { violation: { violationNo: { contains: q.search } } },
                { violation: { citizen: { fullName: { contains: q.search } } } },
              ],
            }
          : {}),
      };
      const orderBy = orderFor<Prisma.PaymentOrderByWithRelationInput>(
        q,
        { amount: (d) => ({ amount: d }), receiptNo: (d) => ({ receiptNo: d }), paidAt: (d) => ({ paidAt: d }) },
        { field: 'paidAt', dir: 'desc' },
      );
      const [rows, total] = await Promise.all([
        db.payment.findMany({ where, orderBy, include: { violation: { include: { citizen: true } } }, ...pageArgs(q) }),
        db.payment.count({ where }),
      ]);
      return pageOf(rows.map(adminPayment), total, q);
    },
  );

  /* -------------------------------------------------------------- incidents */

  const incidents = requirePermission('manage_incidents');

  app.get('/incidents', { preHandler: incidents, schema: { tags: ['admin'], summary: 'Incidents, newest first (last 500)' } }, async () => {
    const rows = await db.incident.findMany({ include: incidentInclude, orderBy: { createdAt: 'desc' }, take: 500 });
    return rows.map((i) => adminIncident(i, files));
  });

  app.get('/incidents/:id', { preHandler: incidents, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const row = await db.incident.findUnique({ where: { id: request.params.id }, include: incidentInclude });
    if (!row) throw notFound('incident');
    return adminIncident(row, files);
  });

  app.post(
    '/incidents/:id/assign',
    { preHandler: incidents, schema: { tags: ['admin'], summary: 'Manually (re)assign an open incident to a unit', params: idParam, body: z.object({ unitId: z.string().max(64) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const unit = await tx.unit.findUnique({ where: { id: request.body.unitId } });
        if (!unit) throw notFound('unit');
        const exists = await tx.incident.count({ where: { id: request.params.id } });
        if (!exists) throw notFound('incident');
        const { count } = await tx.incident.updateMany({ where: { id: request.params.id, status: { not: 'CLOSED' } }, data: { assignedUnitId: unit.id } });
        if (count !== 1) throw conflict('INCIDENT_CLOSED');
        await tx.incidentAssignment.create({ data: { incidentId: request.params.id, unitId: unit.id, byStaffId: staff.id, manual: true } });
        await audit(tx, staff.id, 'incident.assign', 'Incident', request.params.id, { unitId: unit.id });
      });
      const row = await db.incident.findUniqueOrThrow({ where: { id: request.params.id }, include: incidentInclude });
      return adminIncident(row, files);
    },
  );

  /* ------------------------------------------------------------------- laws */

  const laws = requirePermission('manage_laws');

  app.get(
    '/laws',
    { preHandler: laws, schema: { tags: ['admin'], querystring: listQuery.extend({ topic: z.string().max(40).optional(), active: z.enum(['true', 'false']).optional() }) } },
    async (request) => {
      const q = request.query;
      const number = q.search && /^\d+$/.test(q.search) ? Number(q.search) : undefined;
      const where: Prisma.LawArticleWhereInput = {
        ...(q.topic ? { topic: q.topic } : {}),
        ...(q.active ? { active: q.active === 'true' } : {}),
        ...(q.search
          ? { OR: [{ title: { contains: q.search } }, { text: { contains: q.search } }, ...(number ? [{ number }] : [])] }
          : {}),
      };
      const orderBy = orderFor<Prisma.LawArticleOrderByWithRelationInput>(
        q,
        { fine: (d) => ({ fine: d }), topic: (d) => ({ topic: d }), title: (d) => ({ title: d }), number: (d) => ({ number: d }) },
        { field: 'number', dir: 'asc' },
      );
      const [rows, total] = await Promise.all([db.lawArticle.findMany({ where, orderBy, ...pageArgs(q) }), db.lawArticle.count({ where })]);
      return pageOf(rows.map(law), total, q);
    },
  );

  app.post('/laws', { preHandler: laws, schema: { tags: ['admin'], body: lawInput } }, async (request, reply) => {
    const created = await db.$transaction(async (tx) => {
      const l = await tx.lawArticle.create({ data: request.body });
      await audit(tx, principalOf(request).staff.id, 'law.create', 'LawArticle', l.id, { number: l.number });
      return l;
    });
    return reply.status(201).send(law(created));
  });

  // Fines of existing violations are frozen at recording time; editing an article changes future violations only.
  app.put('/laws/:id', { preHandler: laws, schema: { tags: ['admin'], params: idParam, body: lawInput } }, async (request) => {
    const updated = await db.$transaction(async (tx) => {
      const l = await tx.lawArticle.update({ where: { id: request.params.id }, data: request.body });
      await audit(tx, principalOf(request).staff.id, 'law.update', 'LawArticle', l.id, { number: l.number, fine: request.body.fine });
      return l;
    });
    return law(updated);
  });

  app.post('/laws/:id/active', { preHandler: laws, schema: { tags: ['admin'], params: idParam, body: z.object({ active: z.boolean() }) } }, async (request) => {
    const updated = await db.$transaction(async (tx) => {
      const l = await tx.lawArticle.update({ where: { id: request.params.id }, data: { active: request.body.active } });
      await audit(tx, principalOf(request).staff.id, 'law.active', 'LawArticle', l.id, { active: l.active });
      return l;
    });
    return law(updated);
  });
};
