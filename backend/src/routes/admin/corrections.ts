import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { dateToIso } from '../../lib/dates.js';
import { conflict, notFound } from '../../lib/errors.js';
import { joinName, nameOfCitizen } from '../../lib/util.js';
import { audit, messages, notifyCitizen } from '../../services/notify.js';

const idParam = z.object({ id: z.string().max(64) });

type CorrectionRow = Prisma.ProfileCorrectionGetPayload<{ include: { citizen: true; reviewedBy: { select: { fullName: true } } } }>;

export function correctionDto(c: CorrectionRow) {
  const current = nameOfCitizen(c.citizen);
  return {
    id: c.id,
    citizenId: c.citizenId,
    status: c.status,
    reason: c.reason,
    createdAt: c.createdAt.toISOString(),
    current: { name: current, nationalId: c.citizen.nationalId, birthDate: dateToIso(c.citizen.birthDate) },
    requested: {
      name:
        c.firstName || c.fatherName || c.grandfatherName || c.familyName
          ? {
              first: c.firstName ?? current.first,
              father: c.fatherName ?? current.father,
              grandfather: c.grandfatherName ?? current.grandfather,
              family: c.familyName ?? current.family,
            }
          : undefined,
      nationalId: c.nationalId ?? undefined,
      birthDate: c.birthDate ? dateToIso(c.birthDate) : undefined,
    },
    rejectionReason: c.rejectionReason ?? undefined,
    reviewedBy: c.reviewedBy?.fullName,
    reviewedAt: c.reviewedAt?.toISOString(),
  };
}

/** Corrections of identity data verified at account approval: reviewed by an accounts officer. */
export const adminCorrectionsRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db } = app.ctx;
  const accounts = requirePermission('manage_accounts');
  const include = { citizen: true, reviewedBy: { select: { fullName: true } } } as const;

  app.get(
    '/corrections',
    { preHandler: accounts, schema: { tags: ['admin'], querystring: z.object({ status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional() }) } },
    async (request) => {
      const rows = await db.profileCorrection.findMany({
        where: request.query.status ? { status: request.query.status } : {},
        include,
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      return rows.map(correctionDto);
    },
  );

  app.post('/corrections/:id/approve', { preHandler: accounts, schema: { tags: ['admin'], params: idParam } }, async (request) => {
    const staff = principalOf(request).staff;
    await db.$transaction(async (tx) => {
      const c = await tx.profileCorrection.findUnique({ where: { id: request.params.id }, include: { citizen: true } });
      if (!c) throw notFound('correction');
      const { count } = await tx.profileCorrection.updateMany({
        where: { id: c.id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedById: staff.id, reviewedAt: new Date() },
      });
      if (count !== 1) throw conflict('CORRECTION_NOT_PENDING');
      const name = {
        first: c.firstName ?? c.citizen.firstName,
        father: c.fatherName ?? c.citizen.fatherName,
        grandfather: c.grandfatherName ?? c.citizen.grandfatherName,
        family: c.familyName ?? c.citizen.familyName,
      };
      // A national number already used by another live account is refused by the unique index (409).
      await tx.citizen.update({
        where: { id: c.citizenId },
        data: {
          firstName: name.first,
          fatherName: name.father,
          grandfatherName: name.grandfather,
          familyName: name.family,
          fullName: joinName(name),
          ...(c.nationalId ? { nationalId: c.nationalId } : {}),
          ...(c.birthDate ? { birthDate: c.birthDate } : {}),
        },
      });
      await notifyCitizen(tx, c.citizenId, 'account', messages.correctionApproved());
      await audit(tx, staff.id, 'correction.approve', 'ProfileCorrection', c.id, { citizenId: c.citizenId });
    });
    return correctionDto(await db.profileCorrection.findUniqueOrThrow({ where: { id: request.params.id }, include }));
  });

  app.post(
    '/corrections/:id/reject',
    { preHandler: accounts, schema: { tags: ['admin'], params: idParam, body: z.object({ reason: z.string().trim().min(1).max(500) }) } },
    async (request) => {
      const staff = principalOf(request).staff;
      await db.$transaction(async (tx) => {
        const c = await tx.profileCorrection.findUnique({ where: { id: request.params.id } });
        if (!c) throw notFound('correction');
        const { count } = await tx.profileCorrection.updateMany({
          where: { id: c.id, status: 'PENDING' },
          data: { status: 'REJECTED', rejectionReason: request.body.reason, reviewedById: staff.id, reviewedAt: new Date() },
        });
        if (count !== 1) throw conflict('CORRECTION_NOT_PENDING');
        await notifyCitizen(tx, c.citizenId, 'account', messages.correctionRejected(request.body.reason));
        await audit(tx, staff.id, 'correction.reject', 'ProfileCorrection', c.id, { reason: request.body.reason });
      });
      return correctionDto(await db.profileCorrection.findUniqueOrThrow({ where: { id: request.params.id }, include }));
    },
  );
};
