import type { IncidentRepository, LawRepository, ViolationRepository } from '../repositories';
import type { LawArticle } from '../../domain/models';
import { fullName } from '../../lib/format';
import { clock } from '../../lib/clock';
import { ApiError } from '../errors';
import { simulate } from './config';
import { currentStaffName, findOr404, paginate, type MockDb } from './db';
import { distanceKm } from '../../lib/geo';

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

    assign: (id, unitId) =>
      simulate(() => {
        const incident = findOr404(db.incidents, id);
        if (incident.status === 'CLOSED') throw new ApiError('CONFLICT');
        const unit = findOr404(db.units, unitId);
        incident.assignedUnitId = unit.id;
        incident.assignedUnitName = unit.name;
        incident.distanceKm = Math.round(distanceKm(unit.lat, unit.lng, incident.lat, incident.lng) * 10) / 10;
        incident.assignmentLog.push({ at: clock.now().toISOString(), unitName: unit.name, by: currentStaffName(db), manual: true });
        return incident;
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
