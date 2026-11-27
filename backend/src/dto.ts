/**
 * Response mappers. Admin shapes mirror `admin/src/domain/models.ts`; citizen
 * and officer shapes mirror the Dart models in `traffic_core`. Keeping the
 * mapping here means routes never leak columns (password hashes, internal ids).
 */
import type { Prisma } from './generated/prisma/client.js';
import { combineDateTime, dateToIso } from './lib/dates.js';
import type { FileStore } from './lib/files.js';
import { asPersonName, distanceKm, genderOf, money, nameOfCitizen, qrPayload, round1, type PersonName } from './lib/util.js';

/* ------------------------------------------------------------------ includes */

export const requestInclude = {
  citizen: true,
  documents: { include: { upload: true } },
  criminalReview: { include: { reviewedBy: { select: { fullName: true } } } },
  history: { orderBy: { at: 'asc' } },
  bookings: { include: { slot: true }, orderBy: { createdAt: 'asc' } },
  renewedLicense: { select: { licenseNo: true } },
  issued: { select: { id: true } },
} satisfies Prisma.LicenseRequestInclude;
export type RequestRow = Prisma.LicenseRequestGetPayload<{ include: typeof requestInclude }>;

export const documentInclude = { citizen: true, request: { select: { requestNo: true } } } satisfies Prisma.LicenseDocumentInclude;
export type DocumentRow = Prisma.LicenseDocumentGetPayload<{ include: typeof documentInclude }>;

export const violationInclude = {
  article: { select: { number: true, title: true } },
  officer: { select: { fullName: true } },
  citizen: { select: { firstName: true, fatherName: true, grandfatherName: true, familyName: true } },
  payment: { select: { receiptNo: true } },
} satisfies Prisma.ViolationInclude;
export type ViolationRow = Prisma.ViolationGetPayload<{ include: typeof violationInclude }>;

export const incidentInclude = {
  reporter: { select: { firstName: true, fatherName: true, grandfatherName: true, familyName: true, phone: true } },
  photos: { select: { uploadId: true } },
  assignedUnit: true,
  assignments: { include: { unit: { select: { name: true } }, byStaff: { select: { fullName: true } } }, orderBy: { at: 'asc' } },
} satisfies Prisma.IncidentInclude;
export type IncidentRow = Prisma.IncidentGetPayload<{ include: typeof incidentInclude }>;

type CitizenRow = Prisma.CitizenGetPayload<object>;
type BookingRow = RequestRow['bookings'][number];

const iso = (d: Date) => d.toISOString();
const opt = <T>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);
const emptyName: PersonName = { first: '', father: '', grandfather: '', family: '' };

/** The current booking of a type is the latest one (a retake replaces a failed attempt). */
/** The current booking of a type is the latest one not cancelled (a retake or new date replaces older ones). */
const latestBooking = (bookings: BookingRow[], type: 'EYE' | 'DRIVING') => bookings.filter((b) => b.type === type && !b.cancelledAt).at(-1);

export const MAX_POSTPONEMENTS = 2;
const POSTPONE_NOTICE_MS = 24 * 3_600_000;

/** Whether the citizen may postpone the current exam: scheduled, >24 h away, fewer than 2 postponements. */
export function postponableBooking(r: Pick<RequestRow, 'status' | 'pendingExamType' | 'bookings'>, now: Date) {
  const type = r.status === 'EYE_EXAM_SCHEDULED' ? 'EYE' : r.status === 'DRIVING_EXAM_SCHEDULED' ? 'DRIVING' : null;
  if (!type || r.pendingExamType) return null;
  const current = latestBooking(r.bookings, type);
  if (!current || current.result) return null;
  const at = new Date(combineDateTime(dateToIso(current.slot.date), current.slot.time)).getTime();
  if (at - now.getTime() < POSTPONE_NOTICE_MS) return null;
  const used = r.bookings.filter((b) => b.type === type && b.cancelledAt).length;
  return used < MAX_POSTPONEMENTS ? current : null;
}

/* --------------------------------------------------------------------- admin */

export function adminCitizen(c: CitizenRow, files: FileStore) {
  return {
    id: c.id,
    name: nameOfCitizen(c),
    nationalId: c.nationalId,
    gender: genderOf(c.nationalId),
    phone: c.phone,
    birthDate: dateToIso(c.birthDate),
    city: c.city,
    photoUrl: c.photoUploadId ? files.url(c.photoUploadId) : '',
  };
}

export function adminAccount(c: CitizenRow, files: FileStore) {
  return {
    ...adminCitizen(c, files),
    requestNo: c.requestNo,
    status: c.status,
    createdAt: iso(c.createdAt),
    rejectionReason: opt(c.rejectionReason),
    suspensionReason: opt(c.suspensionReason),
  };
}

function adminBooking(b: BookingRow) {
  return {
    id: b.id,
    requestId: b.requestId,
    slotId: b.slotId,
    type: b.type,
    date: dateToIso(b.slot.date),
    time: b.slot.time,
    center: b.slot.center,
    result: opt(b.result),
    resultAt: b.resultAt ? iso(b.resultAt) : undefined,
  };
}

export function adminRequest(r: RequestRow, files: FileStore, canSeeCriminal: boolean) {
  const eye = latestBooking(r.bookings, 'EYE');
  const driving = latestBooking(r.bookings, 'DRIVING');
  return {
    id: r.id,
    requestNo: r.requestNo,
    type: r.type,
    category: r.category,
    status: r.status,
    citizen: adminCitizen(r.citizen, files),
    passportName: { first: r.passportFirst, father: r.passportFather, grandfather: r.passportGrandfather, family: r.passportFamily },
    contactPhone: r.contactPhone,
    createdAt: iso(r.createdAt),
    // Criminal-record data is shown only to staff holding view_criminal_check (spec §3).
    documents: r.documents
      .filter((d) => canSeeCriminal || d.fileType !== 'CRIMINAL_RECORD_CERT')
      .map((d) => ({
        type: d.fileType,
        url: files.url(d.uploadId),
        issueDate: d.issueDate ? dateToIso(d.issueDate) : undefined,
        certificateNumber: opt(d.certificateNumber),
      })),
    criminalReview:
      canSeeCriminal && r.criminalReview
        ? {
            result: r.criminalReview.result,
            note: opt(r.criminalReview.note),
            reviewedBy: r.criminalReview.reviewedBy.fullName,
            reviewedAt: iso(r.criminalReview.reviewedAt),
          }
        : undefined,
    history: r.history.map((h) => ({ status: h.status, at: iso(h.at), by: h.actorName, note: opt(h.note) })),
    rejectionReason: opt(r.rejectionReason),
    eyeExam: eye ? adminBooking(eye) : undefined,
    drivingExam: driving ? adminBooking(driving) : undefined,
    pendingExamType: opt(r.pendingExamType),
    retryAvailableFrom: r.retryAvailableFrom ? dateToIso(r.retryAvailableFrom) : undefined,
    scheduledIssueDate: r.scheduledIssueDate ? dateToIso(r.scheduledIssueDate) : undefined,
    paperLicenseNumber: opt(r.paperLicenseNumber),
    renewedLicenseNo: r.renewedLicense?.licenseNo,
    issuedDocumentId: r.issued?.id,
  };
}

export function examSlot(s: Prisma.ExamSlotGetPayload<object>) {
  return { id: s.id, type: s.type, date: dateToIso(s.date), time: s.time, center: s.center, capacity: s.capacity, booked: s.booked };
}

export function adminDocument(d: DocumentRow, files: FileStore, qrSecret: string) {
  const issue = dateToIso(d.issueDate);
  return {
    id: d.id,
    licenseNo: d.licenseNo,
    category: d.category,
    citizen: adminCitizen(d.citizen, files),
    issueDate: issue,
    expiryDate: dateToIso(d.expiryDate),
    status: d.status,
    source: d.source,
    requestNo: d.request?.requestNo ?? '',
    qrPayload: qrPayload(qrSecret, d.licenseNo, d.citizen.nationalId, issue),
    suspensionReason: opt(d.suspensionReason),
  };
}

export function adminViolation(v: ViolationRow) {
  return {
    id: v.id,
    violationNo: v.violationNo,
    citizenName: v.citizen ? nameOfCitizen(v.citizen) : asPersonName(v.holderName),
    nationalId: v.nationalId,
    licenseNo: opt(v.licenseNo),
    plateNo: opt(v.plateNo),
    articleNumber: v.article.number,
    articleTitle: v.article.title,
    amount: money(v.amount),
    status: v.status,
    at: iso(v.at),
    location: v.locationLabel,
    officerName: v.officer?.fullName ?? '',
  };
}

export function adminPayment(p: Prisma.PaymentGetPayload<{ include: { violation: { include: { citizen: true } } } }>) {
  const v = p.violation;
  return {
    id: p.id,
    receiptNo: p.receiptNo,
    violationNo: v.violationNo,
    citizenName: v.citizen ? nameOfCitizen(v.citizen) : asPersonName(v.holderName),
    amount: money(p.amount),
    paidAt: iso(p.paidAt),
  };
}

export function adminIncident(i: IncidentRow, files: FileStore) {
  const unit = i.assignedUnit;
  return {
    id: i.id,
    incidentNo: i.incidentNo,
    description: i.description,
    hasInjuries: i.hasInjuries,
    lat: i.lat,
    lng: i.lng,
    locationLabel: i.locationLabel,
    status: i.status,
    createdAt: iso(i.createdAt),
    reporterName: i.reporter ? nameOfCitizen(i.reporter) : emptyName,
    reporterPhone: i.reporter?.phone ?? '',
    images: i.photos.map((p) => files.url(p.uploadId)),
    assignedUnitId: unit?.id,
    assignedUnitName: unit?.name,
    distanceKm: unit ? round1(distanceKm(unit.lat, unit.lng, i.lat, i.lng)) : undefined,
    assignmentLog: i.assignments.map((a) => ({
      at: iso(a.at),
      unitName: a.unit.name,
      by: a.byStaff?.fullName ?? '',
      manual: a.manual,
      reason: opt(a.reason),
      distanceKm: opt(a.distanceKm),
    })),
  };
}

export function law(l: Prisma.LawArticleGetPayload<object>) {
  return { id: l.id, number: l.number, topic: l.topic, title: l.title, text: l.text, fine: money(l.fine), active: l.active };
}

export function staffUser(s: Prisma.StaffGetPayload<object>) {
  return {
    id: s.id,
    fullName: s.fullName,
    username: s.username,
    employeeNo: s.employeeNo,
    kind: s.kind,
    role: s.role,
    unitId: opt(s.unitId),
    phone: s.phone,
    status: s.status,
  };
}

export function unit(u: Prisma.UnitGetPayload<object>) {
  return { id: u.id, name: u.name, city: u.city, lat: u.lat, lng: u.lng, status: u.status };
}

export function adminNotification(n: Prisma.NotificationGetPayload<object>) {
  return { id: n.id, title: n.title, body: n.body, at: iso(n.createdAt), read: n.readAt !== null, link: n.route };
}

/* ------------------------------------------------------------------- citizen */

export function citizenProfile(c: CitizenRow) {
  return {
    id: c.id,
    name: nameOfCitizen(c),
    nationalId: c.nationalId,
    gender: genderOf(c.nationalId),
    phone: c.phone,
    birthDate: dateToIso(c.birthDate),
    city: c.city,
    accountStatus: c.status,
  };
}

export function citizenBooking(b: BookingRow) {
  return {
    type: b.type,
    dateTime: combineDateTime(dateToIso(b.slot.date), b.slot.time),
    center: b.slot.center,
    result: opt(b.result),
  };
}

export function citizenRequest(r: RequestRow, files: FileStore) {
  const eye = latestBooking(r.bookings, 'EYE');
  const driving = latestBooking(r.bookings, 'DRIVING');
  return {
    id: r.id,
    requestNo: r.requestNo,
    type: r.type,
    category: r.category,
    status: r.status,
    createdAt: iso(r.createdAt),
    history: r.history.map((h) => ({ status: h.status, at: iso(h.at) })),
    passportName: { first: r.passportFirst, father: r.passportFather, grandfather: r.passportGrandfather, family: r.passportFamily },
    contactPhone: r.contactPhone,
    documents: r.documents.map((d) => ({
      type: d.fileType,
      file: { id: d.uploadId, fileName: d.upload.fileName, url: files.url(d.uploadId) },
      issueDate: d.issueDate ? dateToIso(d.issueDate) : undefined,
      certificateNumber: opt(d.certificateNumber),
    })),
    rejectionReason: opt(r.rejectionReason),
    scheduledIssueDate: r.scheduledIssueDate ? dateToIso(r.scheduledIssueDate) : undefined,
    eyeExam: eye ? citizenBooking(eye) : undefined,
    // Set after a postponement: the request waits for the administration to pick a new date.
    awaitingExamType: opt(r.pendingExamType),
    canPostponeExam: postponableBooking(r, new Date()) !== null,
    drivingExam: driving ? citizenBooking(driving) : undefined,
    retryAvailableFrom: r.retryAvailableFrom ? dateToIso(r.retryAvailableFrom) : undefined,
    paperLicenseNumber: opt(r.paperLicenseNumber),
    renewedLicenseNo: r.renewedLicense?.licenseNo,
  };
}

export function citizenLicense(d: Prisma.LicenseDocumentGetPayload<{ include: { citizen: true } }>, qrSecret: string) {
  const issue = dateToIso(d.issueDate);
  return {
    id: d.id,
    licenseNo: d.licenseNo,
    category: d.category,
    holderName: nameOfCitizen(d.citizen),
    nationalId: d.citizen.nationalId,
    issueDate: issue,
    expiryDate: dateToIso(d.expiryDate),
    status: d.status,
    qrPayload: qrPayload(qrSecret, d.licenseNo, d.citizen.nationalId, issue),
  };
}

export function citizenViolation(v: ViolationRow) {
  return {
    id: v.id,
    violationNo: v.violationNo,
    articleId: v.articleId,
    articleNumber: v.article.number,
    articleTitle: v.article.title,
    at: iso(v.at),
    location: v.locationLabel,
    amount: money(v.amount),
    status: v.status,
    receiptNo: v.payment?.receiptNo,
  };
}

export function citizenReceipt(p: { receiptNo: string; amount: unknown; paidAt: Date; violation: { violationNo: string } }) {
  return { receiptNo: p.receiptNo, violationNo: p.violation.violationNo, amount: money(p.amount as number), paidAt: iso(p.paidAt) };
}

export function publicLaw(l: Prisma.LawArticleGetPayload<object>) {
  return { id: l.id, number: l.number, topic: l.topic, title: l.title, text: l.text, fine: money(l.fine) };
}

export function citizenNotification(n: Prisma.NotificationGetPayload<object>) {
  return { id: n.id, title: n.title, body: n.body, at: iso(n.createdAt), read: n.readAt !== null, route: n.route };
}

export function appSettings(s: Prisma.SettingsGetPayload<object>) {
  return {
    emergencyNumber: s.emergencyNumber,
    contactNumber: s.contactNumber,
    minAgeA: s.minAgeA,
    minAgeB: s.minAgeB,
    licenseValidityYears: s.licenseValidityYears,
    birthCertValidityDays: s.birthCertValidityDays,
    criminalCertValidityDays: s.criminalCertValidityDays,
    retestWaitDays: s.retestWaitDays,
  };
}

/* ------------------------------------------------------------------- officer */

export function officerProfile(s: Prisma.StaffGetPayload<{ include: { unit: true } }>) {
  return {
    id: s.id,
    fullName: s.fullName,
    employeeNo: s.employeeNo,
    unitName: s.unit?.name ?? '',
    unitLocation: { lat: s.unit?.lat ?? 0, lng: s.unit?.lng ?? 0 },
  };
}

export function incomingIncident(i: IncidentRow, from: { lat: number; lng: number }, files: FileStore) {
  return {
    id: i.id,
    incidentNo: i.incidentNo,
    description: i.description,
    hasInjuries: i.hasInjuries,
    location: { lat: i.lat, lng: i.lng },
    locationLabel: i.locationLabel,
    status: i.status,
    reportedAt: iso(i.createdAt),
    reporterName: i.reporter ? `${i.reporter.firstName} ${i.reporter.fatherName} ${i.reporter.grandfatherName} ${i.reporter.familyName}` : '',
    reporterPhone: i.reporter?.phone ?? '',
    photoUrls: i.photos.map((p) => files.url(p.uploadId)),
    distanceKm: round1(distanceKm(from.lat, from.lng, i.lat, i.lng)),
    assignedUnit: i.assignedUnit?.name,
    closeNote: opt(i.closeNote),
  };
}
