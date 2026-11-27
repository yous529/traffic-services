/**
 * Licence-request workflow (spec §0.7 statuses, §0.8 rules). Every transition is
 * a conditional UPDATE (`WHERE status = <expected>`), so two staff acting on the
 * same request cannot both succeed: the loser gets 409 CONFLICT.
 */
import type { Db, DbOrTx, Tx } from '../db.js';
import { nextLicenseNo } from '../db.js';
import type { ExamType, RequestStatus, RequestType } from '../generated/prisma/client.js';
import { addDays, addYears, dateToIso, isoToDate, todayIso, weekStart } from '../lib/dates.js';
import { conflict, notFound } from '../lib/errors.js';
import { displayDate, messages, notifyCitizen } from './notify.js';

export interface Actor {
  type: 'CITIZEN' | 'STAFF' | 'SYSTEM';
  name: string;
  staffId?: string;
}

export const SYSTEM: Actor = { type: 'SYSTEM', name: '' };

/** Statuses that still block a new request for the same category (rejected ones can be resubmitted). */
export const BLOCKING_STATUSES: RequestStatus[] = [
  'UNDER_REVIEW',
  'EYE_EXAM_SCHEDULED',
  'EYE_EXAM_FAILED',
  'DRIVING_EXAM_SCHEDULED',
  'DRIVING_EXAM_FAILED',
  'AWAITING_ISSUANCE',
];

export async function settingsOf(db: DbOrTx) {
  const s = await db.settings.findUnique({ where: { id: 1 } });
  if (!s) throw new Error('settings row missing: run the seed');
  return s;
}

/** Moves a request from one of `from` to `to` atomically and records the history entry. */
export async function transition(
  tx: Tx,
  requestId: string,
  from: RequestStatus[],
  to: RequestStatus,
  actor: Actor,
  extra: Parameters<Tx['licenseRequest']['updateMany']>[0]['data'] = {},
  note?: string,
): Promise<void> {
  const { count } = await tx.licenseRequest.updateMany({ where: { id: requestId, status: { in: from } }, data: { ...extra, status: to } });
  if (count !== 1) throw conflict('REQUEST_STATE_CHANGED', { expected: from, to });
  await tx.statusHistory.create({ data: { requestId, status: to, actorType: actor.type, actorName: actor.name, note: note ?? null } });
}

/** Books a seat atomically: `booked < capacity` is checked in the same UPDATE. */
export async function bookSlot(tx: Tx, requestId: string, slotId: string, type: ExamType): Promise<{ date: string; time: string }> {
  const seats = await tx.$executeRaw`UPDATE ExamSlot SET booked = booked + 1 WHERE id = ${slotId} AND type = ${type} AND booked < capacity`;
  if (seats !== 1) throw conflict('SLOT_UNAVAILABLE');
  await tx.examBooking.create({ data: { requestId, slotId, type } });
  await tx.licenseRequest.update({ where: { id: requestId }, data: { pendingExamType: null, retryAvailableFrom: null } });
  const slot = await tx.examSlot.findUniqueOrThrow({ where: { id: slotId } });
  return { date: dateToIso(slot.date), time: slot.time };
}

/** First slot of `type` with free seats in the calendar week after `examIso` (spec: driving exam the week after the eye exam). */
export async function findNextWeekSlot(db: DbOrTx, type: ExamType, examIso: string) {
  const from = addDays(weekStart(examIso), 7);
  const to = addDays(from, 6);
  const slots = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM ExamSlot
    WHERE type = ${type} AND date BETWEEN ${from} AND ${to} AND booked < capacity
    ORDER BY date, time LIMIT 1`;
  return slots[0]?.id ?? null;
}

/** Issues the digital licence for a request. Renewals replace the old licence first (one ACTIVE per category). */
export async function issueDocument(tx: Tx, requestId: string, issueIso: string, source: RequestType): Promise<string> {
  const request = await tx.licenseRequest.findUniqueOrThrow({ where: { id: requestId } });
  const settings = await settingsOf(tx);
  if (request.renewedLicenseId) {
    await tx.licenseDocument.update({ where: { id: request.renewedLicenseId }, data: { status: 'REPLACED' } });
  }
  const doc = await tx.licenseDocument.create({
    data: {
      licenseNo: await nextLicenseNo(tx, request.category),
      citizenId: request.citizenId,
      category: request.category,
      issueDate: isoToDate(issueIso),
      expiryDate: isoToDate(addYears(issueIso, settings.licenseValidityYears)),
      status: 'ACTIVE',
      source,
      requestId: request.id,
    },
  });
  return doc.id;
}

export type RecordResultOutcome =
  | { kind: 'EYE_PASS_BOOKED'; drivingDate: string; drivingTime: string }
  | { kind: 'EYE_PASS_NO_SLOT' }
  | { kind: 'DRIVING_PASS'; issueDate: string }
  | { kind: 'FAILED'; retryFrom: string };

/** Records an exam result and moves the request along its path (port of the admin mock rules). */
export async function recordResult(tx: Tx, bookingId: string, result: 'PASS' | 'FAIL' | 'ABSENT', actor: Actor): Promise<RecordResultOutcome> {
  const booking = await tx.examBooking.findUnique({ where: { id: bookingId }, include: { slot: true, request: true } });
  if (!booking) throw notFound('booking');
  const examIso = dateToIso(booking.slot.date);
  if (examIso > todayIso()) throw conflict('EXAM_NOT_HELD_YET');
  if (booking.cancelledAt) throw conflict('BOOKING_CANCELLED');
  const latest = await tx.examBooking.findFirst({ where: { requestId: booking.requestId, type: booking.type, cancelledAt: null }, orderBy: { createdAt: 'desc' } });
  if (latest?.id !== booking.id) throw conflict('BOOKING_SUPERSEDED');

  const { count } = await tx.examBooking.updateMany({
    where: { id: bookingId, result: null },
    data: { result, resultAt: new Date(), recordedById: actor.staffId ?? null },
  });
  if (count !== 1) throw conflict('RESULT_ALREADY_RECORDED');

  const request = booking.request;
  const scheduled: RequestStatus = booking.type === 'EYE' ? 'EYE_EXAM_SCHEDULED' : 'DRIVING_EXAM_SCHEDULED';

  if (result !== 'PASS') {
    const settings = await settingsOf(tx);
    const retryFrom = addDays(examIso, settings.retestWaitDays);
    await transition(tx, request.id, [scheduled], booking.type === 'EYE' ? 'EYE_EXAM_FAILED' : 'DRIVING_EXAM_FAILED', actor, {
      pendingExamType: booking.type,
      retryAvailableFrom: isoToDate(retryFrom),
    });
    await notifyCitizen(tx, request.citizenId, 'exams', messages.examFailed(request.requestNo, displayDate(retryFrom)));
    return { kind: 'FAILED', retryFrom };
  }

  if (booking.type === 'EYE') {
    const slotId = await findNextWeekSlot(tx, 'DRIVING', examIso);
    if (!slotId) {
      // Stays EYE_EXAM_SCHEDULED with a passed eye exam; the exam officer assigns a driving slot later.
      await tx.licenseRequest.update({
        where: { id: request.id },
        data: { pendingExamType: 'DRIVING', retryAvailableFrom: isoToDate(addDays(weekStart(examIso), 7)) },
      });
      return { kind: 'EYE_PASS_NO_SLOT' };
    }
    const slot = await bookSlot(tx, request.id, slotId, 'DRIVING');
    await transition(tx, request.id, ['EYE_EXAM_SCHEDULED'], 'DRIVING_EXAM_SCHEDULED', SYSTEM);
    await notifyCitizen(tx, request.citizenId, 'exams', messages.drivingExamScheduled(request.id, request.requestNo, displayDate(slot.date)));
    return { kind: 'EYE_PASS_BOOKED', drivingDate: slot.date, drivingTime: slot.time };
  }

  const issueDate = addDays(examIso, 7);
  await transition(tx, request.id, ['DRIVING_EXAM_SCHEDULED'], 'AWAITING_ISSUANCE', actor, { scheduledIssueDate: isoToDate(issueDate) });
  await notifyCitizen(tx, request.citizenId, 'requests', messages.drivingPassed(request.id, displayDate(issueDate)));
  return { kind: 'DRIVING_PASS', issueDate };
}

/**
 * Time-driven transitions, run by the scheduler:
 *  - AWAITING_ISSUANCE → ISSUED when the scheduled date (7 days after the driving pass) arrives;
 *  - ACTIVE licences past their expiry date → EXPIRED.
 * Each request is issued in its own transaction, so one bad row cannot block the rest.
 */
export async function processScheduled(db: Db): Promise<{ issued: number; expired: number; failed: { requestId: string; error: unknown }[] }> {
  const today = todayIso();
  const due = await db.licenseRequest.findMany({
    where: { status: 'AWAITING_ISSUANCE', scheduledIssueDate: { lte: isoToDate(today) } },
    select: { id: true, citizenId: true, scheduledIssueDate: true },
    take: 500,
  });
  let issued = 0;
  const failed: { requestId: string; error: unknown }[] = [];
  for (const r of due) {
    try {
      await db.$transaction(async (tx) => {
        await transition(tx, r.id, ['AWAITING_ISSUANCE'], 'ISSUED', SYSTEM);
        await issueDocument(tx, r.id, dateToIso(r.scheduledIssueDate ?? isoToDate(today)), 'NEW');
        await notifyCitizen(tx, r.citizenId, 'requests', messages.licenseIssued());
      });
      issued += 1;
    } catch (error) {
      failed.push({ requestId: r.id, error });
    }
  }
  const expired = await db.licenseDocument.updateMany({
    where: { status: 'ACTIVE', expiryDate: { lt: isoToDate(today) } },
    data: { status: 'EXPIRED' },
  });
  return { issued, expired: expired.count, failed };
}
