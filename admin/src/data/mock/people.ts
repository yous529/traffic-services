import type { AuthRepository, UserRepository } from '../repositories';
import type { Session, StaffUser } from '../../domain/models';
import { fullName } from '../../lib/format';
import { ApiError } from '../errors';
import { simulate } from './config';
import { currentStaffName, findOr404, nextId, paginate, type MockDb, type MockStaff } from './db';

const SESSION_KEY = 'traffic-admin.session';

const publicUser = ({ password: _password, ...user }: MockStaff): StaffUser => user;

function buildSession(db: MockDb, staff: MockStaff): Session {
  return { token: `mock-${staff.id}`, user: publicUser(staff), permissions: [...db.matrix[staff.role]] };
}

function storeToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(SESSION_KEY, token);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage unavailable: the session simply won't survive a reload */
  }
}

function readToken(): string | null {
  try {
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function createAuthRepository(db: MockDb): AuthRepository {
  return {
    login: (username, password) =>
      simulate(() => {
        const staff = db.staff.find((s) => s.username === username.trim());
        if (!staff || staff.password !== password) throw new ApiError('INVALID_CREDENTIALS');
        if (staff.status === 'SUSPENDED') throw new ApiError('ACCOUNT_SUSPENDED');
        if (db.matrix[staff.role].length === 0) throw new ApiError('NO_ACCESS');
        db.sessionUserId = staff.id;
        const session = buildSession(db, staff);
        storeToken(session.token);
        return session;
      }),

    logout: () =>
      simulate(() => {
        db.sessionUserId = null;
        storeToken(null);
      }),

    currentSession: () =>
      simulate(() => {
        if (!db.sessionUserId) {
          const token = readToken();
          const staffId = token?.startsWith('mock-') ? token.slice(5) : null;
          if (staffId && db.staff.some((s) => s.id === staffId)) db.sessionUserId = staffId;
        }
        const staff = db.staff.find((s) => s.id === db.sessionUserId);
        if (!staff || staff.status !== 'ACTIVE') return null;
        return buildSession(db, staff);
      }),
  };
}

export function createUserRepository(db: MockDb): UserRepository {
  const ensureUnique = (input: { employeeNo: string; username: string }, exceptId?: string) => {
    if (db.staff.some((s) => s.id !== exceptId && (s.employeeNo === input.employeeNo || s.username === input.username))) {
      throw new ApiError('CONFLICT');
    }
  };

  return {
    listAccountRequests: (params) =>
      simulate(() =>
        paginate(db.accounts, params, {
          searchText: (a) => `${fullName(a.name)} ${a.nationalId} ${a.phone} ${a.requestNo}`,
          matches: (a, f) => (!f.status || a.status === f.status) && (!f.city || a.city === f.city),
          sortValue: (a, field) => (field === 'name' ? fullName(a.name) : field === 'city' ? a.city : field === 'status' ? a.status : a.createdAt),
          defaultSort: { field: 'createdAt', dir: 'desc' },
        }),
      ),

    getAccountRequest: (id) =>
      simulate(() => {
        const account = findOr404(db.accounts, id);
        const others = db.accounts.filter((a) => a.id !== id && a.status !== 'REJECTED');
        return {
          ...account,
          duplicateNationalId: others.some((a) => a.nationalId === account.nationalId),
          duplicatePhone: others.some((a) => a.phone === account.phone),
        };
      }),

    approveAccount: (id) =>
      simulate(() => {
        const account = findOr404(db.accounts, id);
        if (account.status !== 'PENDING') throw new ApiError('CONFLICT');
        account.status = 'ACTIVE';
      }),

    rejectAccount: (id, reason) =>
      simulate(() => {
        const account = findOr404(db.accounts, id);
        if (account.status !== 'PENDING' || !reason.trim()) throw new ApiError('CONFLICT');
        account.status = 'REJECTED';
        account.rejectionReason = reason.trim();
      }),

    listStaff: (params) =>
      simulate(() => {
        const page = paginate(db.staff, params, {
          searchText: (s) => `${s.fullName} ${s.employeeNo} ${s.username}`,
          matches: (s, f) => (!f.kind || s.kind === f.kind) && (!f.role || s.role === f.role) && (!f.status || s.status === f.status),
          sortValue: (s, field) => (field === 'employeeNo' ? s.employeeNo : field === 'role' ? s.role : s.fullName),
          defaultSort: { field: 'employeeNo', dir: 'asc' },
        });
        return { ...page, items: page.items.map(publicUser) };
      }),

    createStaff: (input) =>
      simulate(() => {
        ensureUnique(input);
        const staff: MockStaff = { ...input, id: nextId(db, 'staff-new'), status: 'ACTIVE', password: 'Temp@2026' };
        db.staff.push(staff);
        return { ...publicUser(staff), temporaryPassword: staff.password };
      }),

    updateStaff: (id, input) =>
      simulate(() => {
        const staff = findOr404(db.staff, id);
        ensureUnique(input, id);
        Object.assign(staff, input);
        if (!input.unitId) delete staff.unitId;
        return publicUser(staff);
      }),

    setStaffStatus: (id, status) =>
      simulate(() => {
        if (id === db.sessionUserId) throw new ApiError('CONFLICT');
        findOr404(db.staff, id).status = status;
      }),

    listUnits: () => simulate(() => db.units),

    listCorrections: (status) =>
      simulate(() => db.corrections.filter((c) => !status || c.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    approveCorrection: (id) =>
      simulate(() => {
        const c = findOr404(db.corrections, id);
        if (c.status !== 'PENDING') throw new ApiError('CONFLICT');
        const account = findOr404(db.accounts, c.citizenId);
        if (c.requested.nationalId && db.accounts.some((a) => a.id !== account.id && a.status === 'ACTIVE' && a.nationalId === c.requested.nationalId)) {
          throw new ApiError('CONFLICT');
        }
        if (c.requested.name) account.name = c.requested.name;
        if (c.requested.nationalId) account.nationalId = c.requested.nationalId;
        if (c.requested.birthDate) account.birthDate = c.requested.birthDate;
        c.status = 'APPROVED';
        c.reviewedBy = currentStaffName(db);
        c.reviewedAt = new Date().toISOString();
        return c;
      }),

    rejectCorrection: (id, reason) =>
      simulate(() => {
        const c = findOr404(db.corrections, id);
        if (c.status !== 'PENDING' || !reason.trim()) throw new ApiError('CONFLICT');
        c.status = 'REJECTED';
        c.rejectionReason = reason.trim();
        c.reviewedBy = currentStaffName(db);
        c.reviewedAt = new Date().toISOString();
        return c;
      }),

    getPermissionMatrix: () => simulate(() => db.matrix),

    setPermission: (role, permission, enabled) =>
      simulate(() => {
        if (role === 'SYSTEM_ADMIN' && permission === 'manage_permissions' && !enabled) throw new ApiError('CONFLICT');
        const current = new Set(db.matrix[role]);
        if (enabled) current.add(permission);
        else current.delete(permission);
        db.matrix[role] = [...current];
        return db.matrix;
      }),
  };
}
