import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Config } from './config.js';
import type { Db } from './db.js';
import type { Citizen, Staff, Unit } from './generated/prisma/client.js';
import { bearerToken, TokenService } from './auth/tokens.js';
import { AppError } from './lib/errors.js';
import type { FileStore } from './lib/files.js';

export interface AppContext {
  config: Config;
  db: Db;
  tokens: TokenService;
  files: FileStore;
}

export type OfficerPrincipal = Staff & { unit: Unit | null };
export interface StaffPrincipal {
  staff: Staff;
  permissions: Set<string>;
  token: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    ctx: AppContext;
  }
  interface FastifyRequest {
    citizen: Citizen | null;
    officer: OfficerPrincipal | null;
    principal: StaffPrincipal | null;
  }
}

type Hook = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

/** Citizen routes: valid citizen token, account still ACTIVE, session version current. */
export function citizenGuard(ctx: AppContext): Hook {
  return async (request) => {
    const claims = await ctx.tokens.verify('citizen', bearerToken(request.headers.authorization));
    const citizen = await ctx.db.citizen.findUnique({ where: { id: claims.sub } });
    if (!citizen || citizen.sessionVersion !== claims.ver || citizen.status !== 'ACTIVE') {
      throw new AppError('UNAUTHORIZED', 'session no longer valid');
    }
    request.citizen = citizen;
  };
}

/** Officer routes: valid officer token for an ACTIVE staff member of kind OFFICER. */
export function officerGuard(ctx: AppContext): Hook {
  return async (request) => {
    const claims = await ctx.tokens.verify('officer', bearerToken(request.headers.authorization));
    const staff = await ctx.db.staff.findUnique({ where: { id: claims.sub }, include: { unit: true } });
    if (!staff || staff.kind !== 'OFFICER' || staff.status !== 'ACTIVE' || staff.sessionVersion !== claims.ver) {
      throw new AppError('UNAUTHORIZED', 'session no longer valid');
    }
    request.officer = staff;
  };
}

/** Admin routes: permissions are read from the role matrix on every request (changes apply at once). */
export function staffGuard(ctx: AppContext): Hook {
  return async (request) => {
    const token = bearerToken(request.headers.authorization);
    const claims = await ctx.tokens.verify('staff', token);
    const staff = await ctx.db.staff.findUnique({ where: { id: claims.sub } });
    if (!staff || staff.status !== 'ACTIVE' || staff.sessionVersion !== claims.ver) {
      throw new AppError('UNAUTHORIZED', 'session no longer valid');
    }
    const rows = await ctx.db.rolePermission.findMany({ where: { role: staff.role }, select: { permission: true } });
    if (rows.length === 0) throw new AppError('NO_ACCESS');
    request.principal = { staff, permissions: new Set(rows.map((r) => r.permission)), token };
  };
}

/** preHandler: the staff member needs at least one of the given permissions. */
export function requirePermission(...anyOf: string[]): Hook {
  return async (request) => {
    const principal = request.principal;
    if (!principal) throw new AppError('UNAUTHORIZED');
    if (!anyOf.some((p) => principal.permissions.has(p))) throw new AppError('FORBIDDEN', `requires ${anyOf.join(' or ')}`);
  };
}

export function me(request: FastifyRequest): Citizen {
  if (!request.citizen) throw new AppError('UNAUTHORIZED');
  return request.citizen;
}

export function officerOf(request: FastifyRequest): OfficerPrincipal {
  if (!request.officer) throw new AppError('UNAUTHORIZED');
  return request.officer;
}

export function principalOf(request: FastifyRequest): StaffPrincipal {
  if (!request.principal) throw new AppError('UNAUTHORIZED');
  return request.principal;
}
