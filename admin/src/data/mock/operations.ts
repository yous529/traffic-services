import type { IncidentRepository, LawRepository, ViolationRepository } from '../repositories';
import type { DispatchCandidate, LawArticle, OverdueCitizen } from '../../domain/models';
import type { UnitStatus } from '../../domain/enums';
import { fullName } from '../../lib/format';
import { clock } from '../../lib/clock';
import { ApiError } from '../errors';
import { simulate } from './config';
import { currentStaffName, findOr404, paginate, type MockDb } from './db';
import { distanceKm } from '../../lib/geo';

const NON_PAYMENT_REASON = 'عدم سداد مخالفات تجاوزت مهلة السداد';
const STATUS_RANK: Record<UnitStatus, number> = { AVAILABLE: 0, BUSY: 1, OFF_DUTY: 2 };

/** Same rule as the API: available first, then nearest, then least loaded. */
function rankUnits(db: MockDb, incident: { lat: number; lng: number }): DispatchCandidate[] {
  const ranked = db.units
    .map((u) => ({
      unitId: u.id,
      name: u.name,
      area: u.city,
      status: u.status,
      distanceKm: Math.round(distanceKm(u.lat, u.lng, incident.lat, incident.lng) * 10) / 10,
      openIncidents: db.incidents.filter((i) => i.assignedUnitId === u.id && i.status !== 'CLOSED').length,
      recommended: false,
    }))
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.distanceKm - b.distanceKm || a.openIncidents - b.openIncidents);
  const first = ranked[0];
  if (first && first.status === 'AVAILABLE') first.recommended = true;
  return ranked;
}

export function createViolationRepository(db: MockDb): ViolationRepository {
  return {
    summary: () =>
      simulate(() => ({
        totalCount: db.violations.length,
        dueAmount: db.violations.filter((v) => v.status === 'UNPAID').reduce((sum, v) => sum + v.amount, 0),
        collectedAmount: db.payments.reduce((sum, p) => sum + p.amount, 0),
      })),

    listViolations: (params) =>
      simulate(() =>
        paginate(db.violations, params, {
          searchText: (v) => `${v.violationNo} ${v.nationalId} ${fullName(v.citizenName)} ${v.plateNo ?? ''}`,
          matches: (v, f) =>
            (!f.status || v.status === f.status) &&
            (!f.from || v.at.slice(0, 10) >= f.from) &&
            (!f.to || v.at.slice(0, 10) <= f.to),
          sortValue: (v, field) => (field === 'amount' ? v.amount : field === 'violationNo' ? v.violationNo : field === 'article' ? v.articleNumber : v.at),
          defaultSort: { field: 'at', dir: 'desc' },
        }),
      ),

    overdue: () =>
      simulate(() => {
        const cutoff = clock.now().getTime() - db.settings.paymentGraceDays * 86_400_000;
        const byId = new Map<string, OverdueCitizen>();
        for (const v of db.violations) {
          if (v.status !== 'UNPAID' || new Date(v.at).getTime() >= cutoff) continue;
          const account = db.accounts.find((a) => a.nationalId === v.nationalId && a.status !== 'REJECTED' && a.status !== 'PENDING');
          if (!account) continue;
          const row = byId.get(account.id) ?? {
            citizenId: account.id,
            name: account.name,
            nationalId: account.nationalId,
            phone: account.phone,
            overdueCount: 0,
            overdueAmount: 0,
            oldestAt: v.at,
            accountStatus: account.status,
            ...(account.suspensionReason ? { suspensionReason: account.suspensionReason } : {}),
          };
          row.overdueCount += 1;
          row.overdueAmount += v.amount;
          if (v.at < row.oldestAt) row.oldestAt = v.at;
          byId.set(account.id, row);
        }
        return { graceDays: db.settings.paymentGraceDays, items: [...byId.values()].sort((a, b) => b.overdueAmount - a.overdueAmount) };
      }),

    suspendForNonPayment: (citizenId, note) =>
      simulate(() => {
        const account = findOr404(db.accounts, citizenId);
        if (account.status !== 'ACTIVE') throw new ApiError('CONFLICT');
        account.status = 'SUSPENDED';
        account.suspensionReason = note ? `${NON_PAYMENT_REASON} — ${note}` : NON_PAYMENT_REASON;
      }),

    reinstate: (citizenId) =>
      simulate(() => {
        const account = findOr404(db.accounts, citizenId);
        if (account.status !== 'SUSPENDED') throw new ApiError('CONFLICT');
        account.status = 'ACTIVE';
        delete account.suspensionReason;
      }),

    listPayments: (params) =>
      simulate(() =>
        paginate(db.payments, params, {
          searchText: (p) => `${p.receiptNo} ${p.violationNo} ${fullName(p.citizenName)}`,
          matches: (p, f) => (!f.from || p.paidAt.slice(0, 10) >= f.from) && (!f.to || p.paidAt.slice(0, 10) <= f.to),
          sortValue: (p, field) => (field === 'amount' ? p.amount : field === 'receiptNo' ? p.receiptNo : p.paidAt),
          defaultSort: { field: 'paidAt', dir: 'desc' },
        }),
      ),
  };
}

export function createIncidentRepository(db: MockDb): IncidentRepository {
  return {
    list: () => simulate(() => [...db.incidents].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),

    get: (id) => simulate(() => findOr404(db.incidents, id)),

    candidates: (id) => simulate(() => rankUnits(db, findOr404(db.incidents, id))),

    reassign: (id, unitId, reason) =>
      simulate(() => {
        if (reason.trim().length < 5) throw new ApiError('VALIDATION');
        const incident = findOr404(db.incidents, id);
        if (incident.status === 'CLOSED') throw new ApiError('CONFLICT');
        const unit = findOr404(db.units, unitId);
        if (unit.status === 'OFF_DUTY' || incident.assignedUnitId === unit.id) throw new ApiError('CONFLICT');
        const km = Math.round(distanceKm(unit.lat, unit.lng, incident.lat, incident.lng) * 10) / 10;
        incident.assignedUnitId = unit.id;
        incident.assignedUnitName = unit.name;
        incident.distanceKm = km;
        incident.status = 'NEW';
        incident.assignmentLog.push({ at: clock.now().toISOString(), unitName: unit.name, by: currentStaffName(db), manual: true, reason: reason.trim(), distanceKm: km });
        return incident;
      }),

    setUnitStatus: (unitId, status: UnitStatus) =>
      simulate(() => {
        const unit = findOr404(db.units, unitId);
        unit.status = status;
        return unit;
      }),
  };
}

export function createLawRepository(db: MockDb): LawRepository {
  const ensureUniqueNumber = (number: number, exceptId?: string) => {
    if (db.laws.some((l) => l.number === number && l.id !== exceptId)) throw new ApiError('CONFLICT');
  };
  return {
    list: (params) =>
      simulate(() =>
        paginate(db.laws, params, {
          searchText: (l) => `${l.number} ${l.title} ${l.text}`,
          matches: (l, f) =>
            (!f.topic || l.topic === f.topic) && (!f.active || String(l.active) === f.active),
          sortValue: (l, field) => (field === 'fine' ? l.fine : field === 'topic' ? l.topic : field === 'title' ? l.title : l.number),
          defaultSort: { field: 'number', dir: 'asc' },
        }),
      ),

    create: (input) =>
      simulate(() => {
        ensureUniqueNumber(input.number);
        const law: LawArticle = { ...input, id: `law-${input.number}-${db.laws.length}`, active: true };
        db.laws.push(law);
        return law;
      }),

    update: (id, input) =>
      simulate(() => {
        const law = findOr404(db.laws, id);
        ensureUniqueNumber(input.number, id);
        Object.assign(law, input);
        return law;
      }),

    setActive: (id, active) =>
      simulate(() => {
        const law = findOr404(db.laws, id);
        law.active = active;
        return law;
      }),
  };
}
