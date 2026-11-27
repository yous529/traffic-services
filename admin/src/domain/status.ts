import type { TKey } from '../i18n';
import type {
  AccountStatus,
  DocumentStatus,
  ExamResult,
  IncidentStatus,
  RequestStatus,
  StaffStatus,
  ViolationStatus, UnitStatus, CorrectionStatus } from './enums';

/** Visual tone of a status — each tone maps to one design token. */
export type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'accent' | 'muted';

interface StatusDef {
  label: TKey;
  tone: Tone;
}

/**
 * The single status → (text, colour) map used by <StatusBadge> (spec §0.5, §0.7).
 */
export const STATUS_MAP = {
  account: {
    PENDING: { label: 'enums.accountStatus.PENDING', tone: 'warning' },
    ACTIVE: { label: 'enums.accountStatus.ACTIVE', tone: 'success' },
    REJECTED: { label: 'enums.accountStatus.REJECTED', tone: 'danger' },
    SUSPENDED: { label: 'enums.accountStatus.SUSPENDED', tone: 'danger' },
  } satisfies Record<AccountStatus, StatusDef>,
  request: {
    UNDER_REVIEW: { label: 'enums.requestStatus.UNDER_REVIEW', tone: 'warning' },
    REJECTED: { label: 'enums.requestStatus.REJECTED', tone: 'danger' },
    EYE_EXAM_SCHEDULED: { label: 'enums.requestStatus.EYE_EXAM_SCHEDULED', tone: 'primary' },
    EYE_EXAM_FAILED: { label: 'enums.requestStatus.EYE_EXAM_FAILED', tone: 'danger' },
    DRIVING_EXAM_SCHEDULED: { label: 'enums.requestStatus.DRIVING_EXAM_SCHEDULED', tone: 'primary' },
    DRIVING_EXAM_FAILED: { label: 'enums.requestStatus.DRIVING_EXAM_FAILED', tone: 'danger' },
    AWAITING_ISSUANCE: { label: 'enums.requestStatus.AWAITING_ISSUANCE', tone: 'accent' },
    ISSUED: { label: 'enums.requestStatus.ISSUED', tone: 'success' },
    ACTIVATED: { label: 'enums.requestStatus.ACTIVATED', tone: 'success' },
  } satisfies Record<RequestStatus, StatusDef>,
  document: {
    ACTIVE: { label: 'enums.documentStatus.ACTIVE', tone: 'success' },
    EXPIRED: { label: 'enums.documentStatus.EXPIRED', tone: 'danger' },
    REPLACED: { label: 'enums.documentStatus.REPLACED', tone: 'warning' },
    SUSPENDED: { label: 'enums.documentStatus.SUSPENDED', tone: 'danger' },
  } satisfies Record<DocumentStatus, StatusDef>,
  incident: {
    NEW: { label: 'enums.incidentStatus.NEW', tone: 'danger' },
    IN_PROGRESS: { label: 'enums.incidentStatus.IN_PROGRESS', tone: 'warning' },
    CLOSED: { label: 'enums.incidentStatus.CLOSED', tone: 'success' },
  } satisfies Record<IncidentStatus, StatusDef>,
  violation: {
    UNPAID: { label: 'enums.violationStatus.UNPAID', tone: 'danger' },
    PAID: { label: 'enums.violationStatus.PAID', tone: 'success' },
  } satisfies Record<ViolationStatus, StatusDef>,
  examResult: {
    PASS: { label: 'enums.examResult.PASS', tone: 'success' },
    FAIL: { label: 'enums.examResult.FAIL', tone: 'danger' },
    ABSENT: { label: 'enums.examResult.ABSENT', tone: 'warning' },
  } satisfies Record<ExamResult, StatusDef>,
  staff: {
    ACTIVE: { label: 'enums.staffStatus.ACTIVE', tone: 'success' },
    SUSPENDED: { label: 'enums.staffStatus.SUSPENDED', tone: 'danger' },
  } satisfies Record<StaffStatus, StatusDef>,
  validity: {
    valid: { label: 'enums.validity.valid', tone: 'success' },
    nearExpiry: { label: 'enums.validity.nearExpiry', tone: 'warning' },
    expired: { label: 'enums.validity.expired', tone: 'danger' },
  },
  unit: {
    AVAILABLE: { label: 'enums.unitStatus.AVAILABLE', tone: 'success' },
    BUSY: { label: 'enums.unitStatus.BUSY', tone: 'warning' },
    OFF_DUTY: { label: 'enums.unitStatus.OFF_DUTY', tone: 'muted' },
  } satisfies Record<UnitStatus, StatusDef>,
  correction: {
    PENDING: { label: 'enums.correctionStatus.PENDING', tone: 'warning' },
    APPROVED: { label: 'enums.correctionStatus.APPROVED', tone: 'success' },
    REJECTED: { label: 'enums.correctionStatus.REJECTED', tone: 'danger' },
  } satisfies Record<CorrectionStatus, StatusDef>,
  law: {
    active: { label: 'laws.active', tone: 'success' },
    disabled: { label: 'laws.disabled', tone: 'muted' },
  },
} as const;

export type StatusKind = keyof typeof STATUS_MAP;
export type StatusValue<K extends StatusKind> = keyof (typeof STATUS_MAP)[K];

/** Display order of request timeline stages per request type (spec §0.7 paths). */
export const REQUEST_PATHS = {
  NEW: ['UNDER_REVIEW', 'EYE_EXAM_SCHEDULED', 'DRIVING_EXAM_SCHEDULED', 'AWAITING_ISSUANCE', 'ISSUED'],
  RENEWAL: ['UNDER_REVIEW', 'ISSUED'],
  CONVERSION: ['UNDER_REVIEW', 'ACTIVATED'],
} as const satisfies Record<string, readonly RequestStatus[]>;
