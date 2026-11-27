/**
 * Automatic dispatch (spec: "the machine for speed, the operator for context").
 *
 * The system assigns every new incident instantly to the best unit; the operator
 * keeps the context the machine lacks and can reassign, with a mandatory reason.
 * Ranking: AVAILABLE units first, then BUSY; OFF_DUTY units are never chosen.
 * Within a group, nearer first; equal distance → fewer open incidents.
 */
import type { DbOrTx, Tx } from '../db.js';
import type { UnitStatus } from '../generated/prisma/client.js';
import { distanceKm, round1 } from '../lib/util.js';
import { messages, notifyStaffWith } from './notify.js';

export interface Candidate {
  unitId: string;
  name: string;
  area: string;
  status: UnitStatus;
  distanceKm: number;
  openIncidents: number;
  /** True for the unit the rule would choose now. */
  recommended: boolean;
}

const STATUS_RANK: Record<UnitStatus, number> = { AVAILABLE: 0, BUSY: 1, OFF_DUTY: 2 };

export async function rankUnits(db: DbOrTx, lat: number, lng: number): Promise<Candidate[]> {
  const units = await db.unit.findMany();
  const open = await db.incident.groupBy({ by: ['assignedUnitId'], where: { status: { in: ['NEW', 'IN_PROGRESS'] }, assignedUnitId: { not: null } }, _count: { _all: true } });
  const openOf = (id: string) => open.find((o) => o.assignedUnitId === id)?._count._all ?? 0;
  const ranked = units
    .map((u) => ({ unitId: u.id, name: u.name, area: u.city, status: u.status, distanceKm: round1(distanceKm(u.lat, u.lng, lat, lng)), openIncidents: openOf(u.id), recommended: false }))
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.distanceKm - b.distanceKm || a.openIncidents - b.openIncidents);
  const first = ranked[0];
  if (first && first.status === 'AVAILABLE') first.recommended = true;
  return ranked;
}

/**
 * Assigns an unassigned NEW incident to the best AVAILABLE unit. Returns the unit
 * name, or null when no unit is available (the operator is alerted; the scheduler retries).
 */
export async function autoAssign(tx: Tx, incidentId: string): Promise<string | null> {
  const incident = await tx.incident.findUnique({ where: { id: incidentId } });
  if (!incident || incident.status !== 'NEW' || incident.assignedUnitId) return null;
  const best = (await rankUnits(tx, incident.lat, incident.lng)).find((c) => c.recommended);
  if (!best) return null;
  const { count } = await tx.incident.updateMany({ where: { id: incidentId, status: 'NEW', assignedUnitId: null }, data: { assignedUnitId: best.unitId } });
  if (count !== 1) return null;
  await tx.incidentAssignment.create({
    data: {
      incidentId,
      unitId: best.unitId,
      manual: false,
      distanceKm: best.distanceKm,
      reason: `إسناد آلي: أقرب دورية متاحة (${best.distanceKm} كم)`,
    },
  });
  return best.name;
}

/** Scheduler hook: retries incidents that found no available unit when reported. */
export async function assignWaitingIncidents(db: import('../db.js').Db): Promise<number> {
  const waiting = await db.incident.findMany({ where: { status: 'NEW', assignedUnitId: null }, select: { id: true }, orderBy: { createdAt: 'asc' }, take: 50 });
  let assigned = 0;
  for (const w of waiting) {
    if (await db.$transaction((tx) => autoAssign(tx, w.id))) assigned += 1;
  }
  return assigned;
}

/** A unit becomes BUSY when its officer starts an incident, AVAILABLE again when it has none open. */
export async function refreshUnitStatusAfterIncident(tx: Tx, unitId: string): Promise<void> {
  const unit = await tx.unit.findUnique({ where: { id: unitId } });
  if (!unit || unit.status === 'OFF_DUTY') return;
  const inProgress = await tx.incident.count({ where: { assignedUnitId: unitId, status: 'IN_PROGRESS' } });
  const next: UnitStatus = inProgress > 0 ? 'BUSY' : 'AVAILABLE';
  if (next !== unit.status) await tx.unit.update({ where: { id: unitId }, data: { status: next, statusChangedAt: new Date() } });
}

export async function alertNoUnit(tx: Tx, incidentId: string, incidentNo: string): Promise<void> {
  await notifyStaffWith(tx, 'manage_incidents', messages.staffNoUnitAvailable(incidentId, incidentNo));
}
