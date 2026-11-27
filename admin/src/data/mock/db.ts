import type { ExamType, LicenseCategory, RequestStatus, RequestType } from '../../domain/enums';
import type {
  AccountRequest,
  AppNotification,
  ExamBooking,
  ExamSlot,
  Incident,
  IsoDate,
  LawArticle,
  LicenseDocument,
  LicenseRequest,
  ListParams,
  Page,
  Payment,
  PermissionMatrix,
  ProfileCorrection,
  Settings,
  StaffUser,
  Unit,
  Violation,
} from '../../domain/models';
import { addDays, addYears, parseIso, todayIso, weekStart } from '../../lib/format';
import { ApiError } from '../errors';

export interface MockStaff extends StaffUser {
  password: string;
}

/** In-memory database behind every mock repository. */
export interface MockDb {
  accounts: AccountRequest[];
  requests: LicenseRequest[];
  slots: ExamSlot[];
  bookings: ExamBooking[];
  documents: LicenseDocument[];
  violations: Violation[];
  payments: Payment[];
  incidents: Incident[];
  units: Unit[];
  laws: LawArticle[];
  staff: MockStaff[];
  matrix: PermissionMatrix;
  settings: Settings;
  notifications: AppNotification[];
  corrections: ProfileCorrection[];
  centers: string[];
  counters: Record<string, number>;
  sessionUserId: string | null;
}

export function nextNumber(db: MockDb, key: string, width = 6): string {
  db.counters[key] = (db.counters[key] ?? 0) + 1;
  return `${parseIso(todayIso()).getFullYear()}${String(db.counters[key]).padStart(width, '0')}`;
}

export function nextId(db: MockDb, prefix: string): string {
  db.counters[`id:${prefix}`] = (db.counters[`id:${prefix}`] ?? 0) + 1;
  return `${prefix}-${db.counters[`id:${prefix}`]}`;
}

export function findOr404<T extends { id: string }>(rows: T[], id: string): T {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new ApiError('NOT_FOUND');
  return row;
}

export function currentStaffName(db: MockDb): string {
  return db.staff.find((s) => s.id === db.sessionUserId)?.fullName ?? '';
}

/* ---------------- paging ---------------- */

interface PageOptions<T> {
  searchText: (row: T) => string;
  matches?: (row: T, filters: Record<string, string | undefined>) => boolean;
  sortValue: (row: T, field: string) => string | number;
  defaultSort: { field: string; dir: 'asc' | 'desc' };
}

/** Server-side style search → filter → sort → page. */
export function paginate<T>(rows: T[], params: ListParams, options: PageOptions<T>): Page<T> {
  const search = params.search?.trim().toLowerCase();
  const filters = params.filters ?? {};
  let result = rows.filter((row) => {
    if (search && !options.searchText(row).toLowerCase().includes(search)) return false;
    return options.matches ? options.matches(row, filters) : true;
  });
  const field = params.sortBy ?? options.defaultSort.field;
  const dir = params.sortBy ? (params.sortDir ?? 'asc') : options.defaultSort.dir;
  result = [...result].sort((a, b) => {
    const va = options.sortValue(a, field);
    const vb = options.sortValue(b, field);
    const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'ar');
    return dir === 'asc' ? cmp : -cmp;
  });
  const start = (params.page - 1) * params.pageSize;
  return {
    items: result.slice(start, start + params.pageSize),
    total: result.length,
    page: params.page,
    pageSize: params.pageSize,
  };
}

/* ---------------- domain helpers shared by seed and repositories ---------------- */

export function makeLicenseNo(db: MockDb, category: LicenseCategory): string {
  db.counters.license = (db.counters.license ?? 400000) + 7;
  return `${category}${String(db.counters.license).padStart(8, '0')}`;
}

export function issueDocument(
  db: MockDb,
  request: LicenseRequest,
  issueDate: IsoDate,
  source: RequestType,
): LicenseDocument {
  const licenseNo = makeLicenseNo(db, request.category);
  const doc: LicenseDocument = {
    id: nextId(db, 'doc'),
    licenseNo,
    category: request.category,
    citizen: request.citizen,
    issueDate,
    expiryDate: addYears(issueDate, db.settings.licenseValidityYears),
    status: 'ACTIVE',
    source,
    requestNo: request.requestNo,
    qrPayload: `LYTRF|${licenseNo}|${request.citizen.nationalId}|${issueDate}`,
  };
  db.documents.push(doc);
  request.issuedDocumentId = doc.id;
  return doc;
}

export function pushHistory(request: LicenseRequest, status: RequestStatus, at: string, by: string, note?: string) {
  request.status = status;
  request.history.push({ status, at, by, ...(note ? { note } : {}) });
}

export function bookSlot(db: MockDb, request: LicenseRequest, slot: ExamSlot): ExamBooking {
  if (slot.booked >= slot.capacity) throw new ApiError('CONFLICT');
  slot.booked += 1;
  const booking: ExamBooking = {
    id: nextId(db, 'booking'),
    requestId: request.id,
    slotId: slot.id,
    type: slot.type,
    date: slot.date,
    time: slot.time,
    center: slot.center,
  };
  db.bookings.push(booking);
  if (slot.type === 'EYE') request.eyeExam = booking;
  else request.drivingExam = booking;
  delete request.pendingExamType;
  delete request.retryAvailableFrom;
  return booking;
}

/** First driving slot with free capacity in the calendar week after `examDate`. */
export function findNextWeekSlot(db: MockDb, type: ExamType, examDate: IsoDate): ExamSlot | undefined {
  const from = addDays(weekStart(examDate), 7);
  const to = addDays(from, 6);
  return db.slots
    .filter((s) => s.type === type && s.date >= from && s.date <= to && s.booked < s.capacity)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
}

/**
 * Time-driven transitions the backend would run as jobs:
 *  - AWAITING_ISSUANCE → ISSUED when the scheduled date arrives (7 days after the driving pass),
 *  - ACTIVE documents past their expiry → EXPIRED.
 */
export function processScheduled(db: MockDb): void {
  const today = todayIso();
  for (const request of db.requests) {
    if (request.status === 'AWAITING_ISSUANCE' && request.scheduledIssueDate && request.scheduledIssueDate <= today) {
      issueDocument(db, request, request.scheduledIssueDate, 'NEW');
      pushHistory(request, 'ISSUED', `${request.scheduledIssueDate}T08:00:00`, '');
    }
  }
  for (const doc of db.documents) {
    if (doc.status === 'ACTIVE' && doc.expiryDate < today) doc.status = 'EXPIRED';
  }
}
