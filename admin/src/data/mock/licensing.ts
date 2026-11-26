import type { DocumentRepository, ExamRepository, LicenseRequestRepository } from '../repositories';
import type { AwaitingIssuanceItem, AwaitingSlotItem, ExamSlot, LicenseRequest, PendingExamResult, RecordResultOutcome } from '../../domain/models';
import { addDays, fullName, todayIso, weekStart } from '../../lib/format';
import { ApiError } from '../errors';
import { clock } from '../../lib/clock';
import { simulate } from './config';
import {
  bookSlot,
  currentStaffName,
  findNextWeekSlot,
  findOr404,
  issueDocument,
  nextId,
  paginate,
  processScheduled,
  pushHistory,
  type MockDb,
} from './db';

const nowIso = () => clock.now().toISOString();

function requireUnderReview(request: LicenseRequest) {
  if (request.status !== 'UNDER_REVIEW') throw new ApiError('CONFLICT');
}

function requireClearReview(request: LicenseRequest) {
  if (request.criminalReview?.result !== 'CLEAR') throw new ApiError('CONFLICT');
}

export function createLicenseRequestRepository(db: MockDb): LicenseRequestRepository {
  return {
    list: (params) =>
      simulate(() => {
        processScheduled(db);
        return paginate(db.requests, params, {
          searchText: (r) => `${r.requestNo} ${fullName(r.citizen.name)} ${r.citizen.nationalId}`,
          matches: (r, f) =>
            (!f.type || r.type === f.type) &&
            (!f.category || r.category === f.category) &&
            (!f.status || r.status === f.status) &&
            (!f.from || r.createdAt.slice(0, 10) >= f.from) &&
            (!f.to || r.createdAt.slice(0, 10) <= f.to),
          sortValue: (r, field) =>
            field === 'name' ? fullName(r.citizen.name) : field === 'requestNo' ? r.requestNo : field === 'status' ? r.status : field === 'type' ? r.type : field === 'category' ? r.category : r.createdAt,
          defaultSort: { field: 'createdAt', dir: 'desc' },
        });
      }),

    get: (id) =>
      simulate(() => {
        processScheduled(db);
        return findOr404(db.requests, id);
      }),

    saveCriminalReview: (id, result, note) =>
      simulate(() => {
        const request = findOr404(db.requests, id);
        requireUnderReview(request);
        if (request.type === 'CONVERSION') throw new ApiError('CONFLICT');
        if (result === 'HAS_RECORD' && !note?.trim()) throw new ApiError('VALIDATION');
        request.criminalReview = {
          result,
          ...(note?.trim() ? { note: note.trim() } : {}),
          reviewedBy: currentStaffName(db),
          reviewedAt: nowIso(),
        };
        return request;
      }),

    approveNewWithEyeExam: (id, slotId) =>
      simulate(() => {
        const request = findOr404(db.requests, id);
        requireUnderReview(request);
        requireClearReview(request);
        if (request.type !== 'NEW') throw new ApiError('CONFLICT');
        const slot = findOr404(db.slots, slotId);
        if (slot.type !== 'EYE' || slot.date < todayIso()) throw new ApiError('CONFLICT');
        bookSlot(db, request, slot);
        pushHistory(request, 'EYE_EXAM_SCHEDULED', nowIso(), currentStaffName(db));
        return request;
      }),

    approveRenewal: (id) =>
      simulate(() => {
        const request = findOr404(db.requests, id);
        requireUnderReview(request);
        requireClearReview(request);
        if (request.type !== 'RENEWAL') throw new ApiError('CONFLICT');
        const old = db.documents.find((d) => d.licenseNo === request.renewedLicenseNo);
        if (old) old.status = 'REPLACED';
        issueDocument(db, request, todayIso(), 'RENEWAL');
        pushHistory(request, 'ISSUED', nowIso(), currentStaffName(db));
        return request;
      }),

    activateConversion: (id) =>
      simulate(() => {
        const request = findOr404(db.requests, id);
        requireUnderReview(request);
        if (request.type !== 'CONVERSION') throw new ApiError('CONFLICT');
        issueDocument(db, request, todayIso(), 'CONVERSION');
        pushHistory(request, 'ACTIVATED', nowIso(), currentStaffName(db));
        return request;
      }),

    reject: (id, reason) =>
      simulate(() => {
        const request = findOr404(db.requests, id);
        requireUnderReview(request);
        if (!reason.trim()) throw new ApiError('VALIDATION');
        request.rejectionReason = reason.trim();
        pushHistory(request, 'REJECTED', nowIso(), currentStaffName(db), reason.trim());
        return request;
      }),
  };
}

const bySlotOrder = (a: ExamSlot, b: ExamSlot) => (a.date + a.time).localeCompare(b.date + b.time);

export function createExamRepository(db: MockDb): ExamRepository {
  return {
    listSlots: (from, to) => simulate(() => db.slots.filter((s) => s.date >= from && s.date <= to).sort(bySlotOrder)),

    listCenters: () => simulate(() => db.centers),

    listAvailableSlots: (type, from) =>
      simulate(() => {
        const start = from > todayIso() ? from : todayIso();
        return db.slots
          .filter((s) => s.type === type && s.date >= start && s.booked < s.capacity)
          .sort(bySlotOrder)
          .slice(0, 30);
      }),

    createSlot: (input) =>
      simulate(() => {
        if (input.capacity < 1 || input.date < todayIso()) throw new ApiError('VALIDATION');
        const slot: ExamSlot = { id: nextId(db, 'slot'), ...input, booked: 0 };
        db.slots.push(slot);
        return slot;
      }),

    listAwaitingSlot: () =>
      simulate(() =>
        db.requests
          .filter((r) => r.pendingExamType)
          .map((r): AwaitingSlotItem => ({
            requestId: r.id,
            requestNo: r.requestNo,
            category: r.category,
            examType: r.pendingExamType ?? 'EYE',
            citizenName: r.citizen.name,
            availableFrom: r.retryAvailableFrom ?? todayIso(),
            isRetake: r.status === 'EYE_EXAM_FAILED' || r.status === 'DRIVING_EXAM_FAILED',
          }))
          .sort((a, b) => a.availableFrom.localeCompare(b.availableFrom)),
      ),

    listPendingResults: () =>
      simulate(() => {
        const today = todayIso();
        return db.bookings
          .filter((b) => !b.result && b.date <= today)
          .flatMap((booking): PendingExamResult[] => {
            const request = db.requests.find((r) => r.id === booking.requestId);
            const current = booking.type === 'EYE' ? request?.eyeExam : request?.drivingExam;
            if (!request || current?.id !== booking.id) return [];
            return [{ booking, request: { id: request.id, requestNo: request.requestNo, category: request.category, type: request.type }, citizenName: request.citizen.name }];
          })
          .sort((a, b) => (a.booking.date + a.booking.time).localeCompare(b.booking.date + b.booking.time));
      }),

    assignSlot: (requestId, slotId) =>
      simulate(() => {
        const request = findOr404(db.requests, requestId);
        const slot = findOr404(db.slots, slotId);
        if (!request.pendingExamType || request.pendingExamType !== slot.type) throw new ApiError('CONFLICT');
        if (request.retryAvailableFrom && slot.date < request.retryAvailableFrom) throw new ApiError('CONFLICT');
        bookSlot(db, request, slot);
        pushHistory(request, slot.type === 'EYE' ? 'EYE_EXAM_SCHEDULED' : 'DRIVING_EXAM_SCHEDULED', nowIso(), currentStaffName(db));
      }),

    recordResult: (bookingId, result) =>
      simulate((): RecordResultOutcome => {
        const booking = findOr404(db.bookings, bookingId);
        if (booking.result || booking.date > todayIso()) throw new ApiError('CONFLICT');
        const request = findOr404(db.requests, booking.requestId);
        booking.result = result;
        booking.resultAt = nowIso();
        // keep the request's embedded copy in sync
        if (booking.type === 'EYE') request.eyeExam = { ...booking };
        else request.drivingExam = { ...booking };
        const by = currentStaffName(db);

        if (result !== 'PASS') {
          const retryFrom = addDays(booking.date, db.settings.retestWaitDays);
          pushHistory(request, booking.type === 'EYE' ? 'EYE_EXAM_FAILED' : 'DRIVING_EXAM_FAILED', nowIso(), by);
          request.pendingExamType = booking.type;
          request.retryAvailableFrom = retryFrom;
          return { kind: 'FAILED', retryFrom };
        }
        if (booking.type === 'EYE') {
          const slot = findNextWeekSlot(db, 'DRIVING', booking.date);
          if (!slot) {
            request.pendingExamType = 'DRIVING';
            request.retryAvailableFrom = addDays(weekStart(booking.date), 7);
            return { kind: 'EYE_PASS_NO_SLOT' };
          }
          bookSlot(db, request, slot);
          pushHistory(request, 'DRIVING_EXAM_SCHEDULED', nowIso(), '');
          return { kind: 'EYE_PASS_BOOKED', drivingDate: slot.date, drivingTime: slot.time };
        }
        const issueDate = addDays(booking.date, 7);
        request.scheduledIssueDate = issueDate;
        pushHistory(request, 'AWAITING_ISSUANCE', nowIso(), by);
        return { kind: 'DRIVING_PASS', issueDate };
      }),
  };
}

export function createDocumentRepository(db: MockDb): DocumentRepository {
  return {
    listAwaitingIssuance: (params) =>
      simulate(() => {
        processScheduled(db);
        const rows = db.requests
          .filter((r) => r.status === 'AWAITING_ISSUANCE')
          .map((r): AwaitingIssuanceItem => ({
            requestId: r.id,
            requestNo: r.requestNo,
            category: r.category,
            citizenName: r.citizen.name,
            nationalId: r.citizen.nationalId,
            drivingPassedAt: r.drivingExam?.date ?? '',
            scheduledIssueDate: r.scheduledIssueDate ?? '',
          }));
        return paginate(rows, params, {
          searchText: (r) => `${r.requestNo} ${fullName(r.citizenName)} ${r.nationalId}`,
          matches: (r, f) => !f.category || r.category === f.category,
          sortValue: (r, field) => (field === 'requestNo' ? r.requestNo : field === 'name' ? fullName(r.citizenName) : r.scheduledIssueDate),
          defaultSort: { field: 'scheduledIssueDate', dir: 'asc' },
        });
      }),

    listIssued: (params) =>
      simulate(() => {
        processScheduled(db);
        return paginate(db.documents, params, {
          searchText: (d) => `${d.licenseNo} ${d.citizen.nationalId} ${fullName(d.citizen.name)}`,
          matches: (d, f) => (!f.status || d.status === f.status) && (!f.source || d.source === f.source) && (!f.category || d.category === f.category),
          sortValue: (d, field) =>
            field === 'licenseNo' ? d.licenseNo : field === 'name' ? fullName(d.citizen.name) : field === 'expiryDate' ? d.expiryDate : d.issueDate,
          defaultSort: { field: 'issueDate', dir: 'desc' },
        });
      }),

    get: (id) => simulate(() => findOr404(db.documents, id)),

    suspend: (id, reason) =>
      simulate(() => {
        const doc = findOr404(db.documents, id);
        if (doc.status !== 'ACTIVE' || !reason.trim()) throw new ApiError('CONFLICT');
        doc.status = 'SUSPENDED';
        doc.suspensionReason = reason.trim();
        return doc;
      }),
  };
}
