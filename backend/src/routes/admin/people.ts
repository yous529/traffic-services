import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import { adminAccount, staffUser, unit } from '../../dto.js';
import type { Prisma, RoleId } from '../../generated/prisma/client.js';
import { AppError, conflict, notFound } from '../../lib/errors.js';
import { listQuery, orderFor, pageArgs, pageOf } from '../../lib/paging.js';
import { hashPassword } from '../../lib/passwords.js';
import { randomToken } from '../../lib/util.js';
import { audit, messages, notifyCitizen } from '../../services/notify.js';
import { CITIES, phoneSchema } from '../citizen/auth.js';

export const PERMISSIONS = [
  'view_dashboard',
  'manage_accounts',
  'manage_license_requests',
  'view_criminal_check',
  'manage_exams',
  'manage_issuance',
  'suspend_documents',
  'view_violations',
  'manage_collections',
  'manage_incidents',
  'manage_laws',
  'manage_users',
  'manage_permissions',
  'view_reports',
  'manage_settings',
] as const;
export const ROLES = ['SYSTEM_ADMIN', 'LICENSE_OFFICER', 'EXAM_OFFICER', 'OPERATIONS_OFFICER', 'FINANCE_OFFICER', 'TRAFFIC_OFFICER'] as const;

const idParam = z.object({ id: z.string().max(64) });
const reasonBody = z.object({ reason: z.string().trim().min(1).max(500) });

const staffInput = z.object({
  fullName: z.string().trim().min(5).max(120),
  username: z.string().trim().regex(/^[a-z0-9._-]{3,30}$/, 'lowercase letters, digits, . _ -'),
  employeeNo: z.string().trim().regex(/^\d{3,10}$/),
  kind: z.enum(['OFFICER', 'EMPLOYEE']),
  role: z.enum(ROLES),
  unitId: z.string().max(64).optional().or(z.literal('').transform(() => undefined)),
  phone: phoneSchema,
});

async function matrix(db: Prisma.TransactionClient | import('../../db.js').Db) {
  const rows = await db.rolePermission.findMany();
  const result = Object.fromEntries(ROLES.map((r) => [r, [] as string[]])) as Record<RoleId, string[]>;
  for (const row of rows) result[row.role].push(row.permission);
  for (const role of ROLES) result[role].sort((a, b) => PERMISSIONS.indexOf(a as never) - PERMISSIONS.indexOf(b as never));
  return result;
}

export const adminPeopleRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files } = app.ctx;

  /* ------------------------------------------------------- account requests */

  const accounts = requirePermission('manage_accounts');

  app.get(
    '/accounts',
    {
      preHandler: accounts,
      schema: { tags: ['admin'], querystring: listQuery.extend({ status: z.enum(['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED']).optional(), city: z.string().max(40).optional() }) },
    },
    async (request) => {
      const q = request.query;
      const where: Prisma.CitizenWhereInput = {
        ...(q.status ? { status: q.status } : {}),
        ...(q.city ? { city: q.city } : {}),
        ...(q.search
          ? { OR: [{ fullName: { contains: q.search } }, { nationalId: { contains: q.search } }, { phone: { contains: q.search } }, { requestNo: { contains: q.search } }] }
          : {}),
      };
      const orderBy = orderFor<Prisma.CitizenOrderByWithRelationInput>(
        q,
        { name: (d) => ({ fullName: d }), city: (d) => ({ city: d }), status: (d) => ({ status: d }), createdAt: (d) => ({ createdAt: d }) },
        { field: 'createdAt', dir: 'desc' },
      );
      const [rows, total] = await Promise.all([db.citizen.findMany({ where, orderBy, ...pageArgs(q) }), db.citizen.count({ where })]);
      return pageOf(rows.map((c) => adminAccount(c, files)), total, q);
    },
  );

  app.get('/accounts/:id', { preHandler: accounts, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const c = await db.citizen.findUnique({ where: { id: request.params.id } });
    if (!c) throw notFound('account');
    const others = { id: { not: c.id }, status: { not: 'REJECTED' as const } };
    const [dupId, dupPhone] = await Promise.all([
      db.citizen.count({ where: { ...others, nationalId: c.nationalId } }),
      db.citizen.count({ where: { ...others, phone: c.phone } }),
    ]);
    return { ...adminAccount(c, files), duplicateNationalId: dupId > 0, duplicatePhone: dupPhone > 0 };
  });

  app.post('/accounts/:id/approve', { preHandler: accounts, schema: { tags: ['admin'], params: idParam } }, async (request, reply) => {
    const actor = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const c = await tx.citizen.findUnique({ where: { id: request.params.id } });
      if (!c) throw notFound('account');
      // An active account with the same national number or phone makes the unique index reject this (409).
      const { count } = await tx.citizen.updateMany({ where: { id: c.id, status: 'PENDING' }, data: { status: 'ACTIVE' } });
      if (count !== 1) throw conflict('ACCOUNT_NOT_PENDING');
      await notifyCitizen(tx, c.id, 'account', messages.accountApproved(c.requestNo));
      await audit(tx, actor.id, 'account.approve', 'Citizen', c.id);
    });
    return reply.status(204).send();
  });

  app.post('/accounts/:id/reject', { preHandler: accounts, schema: { tags: ['admin'], params: idParam, body: reasonBody } }, async (request, reply) => {
    const actor = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const exists = await tx.citizen.count({ where: { id: request.params.id } });
      if (!exists) throw notFound('account');
      const { count } = await tx.citizen.updateMany({
        where: { id: request.params.id, status: 'PENDING' },
        data: { status: 'REJECTED', rejectionReason: request.body.reason },
      });
      if (count !== 1) throw conflict('ACCOUNT_NOT_PENDING');
      await audit(tx, actor.id, 'account.reject', 'Citizen', request.params.id, { reason: request.body.reason });
    });
    return reply.status(204).send();
  });

  /* ------------------------------------------------------------------ staff */

  const users = requirePermission('manage_users');

  app.get(
    '/staff',
    {
      preHandler: users,
      schema: { tags: ['admin'], querystring: listQuery.extend({ kind: z.enum(['OFFICER', 'EMPLOYEE']).optional(), role: z.enum(ROLES).optional(), status: z.enum(['ACTIVE', 'SUSPENDED']).optional() }) },
    },
    async (request) => {
      const q = request.query;
      const where: Prisma.StaffWhereInput = {
        ...(q.kind ? { kind: q.kind } : {}),
        ...(q.role ? { role: q.role } : {}),
        ...(q.status ? { status: q.status } : {}),
        ...(q.search
          ? { OR: [{ fullName: { contains: q.search } }, { employeeNo: { contains: q.search } }, { username: { contains: q.search } }] }
          : {}),
      };
      const orderBy = orderFor<Prisma.StaffOrderByWithRelationInput>(
        q,
        { employeeNo: (d) => ({ employeeNo: d }), role: (d) => ({ role: d }), fullName: (d) => ({ fullName: d }) },
        { field: 'employeeNo', dir: 'asc' },
      );
      const [rows, total] = await Promise.all([db.staff.findMany({ where, orderBy, ...pageArgs(q) }), db.staff.count({ where })]);
      return pageOf(rows.map(staffUser), total, q);
    },
  );

  async function checkUnit(input: z.infer<typeof staffInput>) {
    if (input.kind === 'OFFICER' && !input.unitId) throw new AppError('VALIDATION', 'invalid input', undefined, { unitId: 'required for officers' });
    if (input.unitId && !(await db.unit.count({ where: { id: input.unitId } }))) {
      throw new AppError('VALIDATION', 'invalid input', undefined, { unitId: 'unknown unit' });
    }
  }

  app.post('/staff', { preHandler: users, schema: { tags: ['admin'], summary: 'Create a staff member; the response carries a one-time temporary password', body: staffInput } }, async (request, reply) => {
    const input = request.body;
    await checkUnit(input);
    const temporaryPassword = `Tmp-${randomToken(6)}1`;
    const created = await db.$transaction(async (tx) => {
      const s = await tx.staff.create({ data: { ...input, unitId: input.unitId ?? null, passwordHash: await hashPassword(temporaryPassword) } });
      await audit(tx, principalOf(request).staff.id, 'staff.create', 'Staff', s.id, { username: s.username, role: s.role });
      return s;
    });
    return reply.status(201).send({ ...staffUser(created), temporaryPassword });
  });

  app.put('/staff/:id', { preHandler: users, schema: { tags: ['admin'], params: idParam, body: staffInput } }, async (request) => {
    const input = request.body;
    await checkUnit(input);
    const updated = await db.$transaction(async (tx) => {
      const before = await tx.staff.findUnique({ where: { id: request.params.id } });
      if (!before) throw notFound('staff');
      const s = await tx.staff.update({
        where: { id: before.id },
        // A role change revokes open sessions so the new permissions apply cleanly.
        data: { ...input, unitId: input.unitId ?? null, ...(before.role !== input.role ? { sessionVersion: { increment: 1 } } : {}) },
      });
      await audit(tx, principalOf(request).staff.id, 'staff.update', 'Staff', s.id, { role: s.role });
      return s;
    });
    return staffUser(updated);
  });

  app.post(
    '/staff/:id/status',
    { preHandler: users, schema: { tags: ['admin'], params: idParam, body: z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) }) } },
    async (request, reply) => {
      const actor = principalOf(request).staff;
      if (request.params.id === actor.id) throw conflict('CANNOT_CHANGE_OWN_STATUS');
      await db.$transaction(async (tx) => {
        const exists = await tx.staff.count({ where: { id: request.params.id } });
        if (!exists) throw notFound('staff');
        await tx.staff.update({
          where: { id: request.params.id },
          data: { status: request.body.status, ...(request.body.status === 'SUSPENDED' ? { sessionVersion: { increment: 1 } } : {}) },
        });
        await audit(tx, actor.id, 'staff.status', 'Staff', request.params.id, { status: request.body.status });
      });
      return reply.status(204).send();
    },
  );

  app.get('/units', { preHandler: requirePermission('manage_users', 'manage_incidents'), schema: { tags: ['admin'] } }, async () =>
    (await db.unit.findMany({ orderBy: { name: 'asc' } })).map(unit),
  );

  /* ------------------------------------------------------------ permissions */

  app.get('/permissions', { preHandler: requirePermission('manage_permissions', 'manage_users'), schema: { tags: ['admin'] } }, async () => matrix(db));

  app.put(
    '/permissions',
    {
      preHandler: requirePermission('manage_permissions'),
      schema: { tags: ['admin'], body: z.object({ role: z.enum(ROLES), permission: z.enum(PERMISSIONS), enabled: z.boolean() }) },
    },
    async (request) => {
      const { role, permission, enabled } = request.body;
      // The system administrator must always keep the ability to manage permissions.
      if (role === 'SYSTEM_ADMIN' && permission === 'manage_permissions' && !enabled) throw conflict('LOCKED_PERMISSION');
      return db.$transaction(async (tx) => {
        if (enabled) {
          await tx.rolePermission.upsert({ where: { role_permission: { role, permission } }, create: { role, permission }, update: {} });
        } else {
          await tx.rolePermission.deleteMany({ where: { role, permission } });
        }
        await audit(tx, principalOf(request).staff.id, 'permission.set', 'RolePermission', `${role}:${permission}`, { enabled });
        return matrix(tx);
      });
    },
  );
};

export { CITIES };
