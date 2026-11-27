/** ENUM values — must match spec §0.7 verbatim. */

export const ACCOUNT_STATUSES = ['PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const REQUEST_TYPES = ['NEW', 'RENEWAL', 'CONVERSION'] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

export const LICENSE_CATEGORIES = ['A', 'B'] as const;
export type LicenseCategory = (typeof LICENSE_CATEGORIES)[number];

export const REQUEST_STATUSES = [
  'UNDER_REVIEW',
  'REJECTED',
  'EYE_EXAM_SCHEDULED',
  'EYE_EXAM_FAILED',
  'DRIVING_EXAM_SCHEDULED',
  'DRIVING_EXAM_FAILED',
  'AWAITING_ISSUANCE',
  'ISSUED',
  'ACTIVATED',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const FILE_TYPES = [
  'ID_OR_PASSPORT',
  'BIRTH_CERT',
  'RESIDENCE_CERT',
  'PERSONAL_PHOTO',
  'CRIMINAL_RECORD_CERT',
  'PAPER_LICENSE',
] as const;
export type FileType = (typeof FILE_TYPES)[number];

export const EXAM_RESULTS = ['PASS', 'FAIL', 'ABSENT'] as const;
export type ExamResult = (typeof EXAM_RESULTS)[number];

export const EXAM_TYPES = ['EYE', 'DRIVING'] as const;
export type ExamType = (typeof EXAM_TYPES)[number];

export const DOCUMENT_STATUSES = ['ACTIVE', 'EXPIRED', 'REPLACED', 'SUSPENDED'] as const;
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];

export const INCIDENT_STATUSES = ['NEW', 'IN_PROGRESS', 'CLOSED'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const VIOLATION_STATUSES = ['UNPAID', 'PAID'] as const;
export type ViolationStatus = (typeof VIOLATION_STATUSES)[number];

/** Derived from the first digit of the national number (1 = male, 2 = female). */
export const GENDERS = ['MALE', 'FEMALE'] as const;
export type Gender = (typeof GENDERS)[number];

/** Tripoli areas (the system covers Tripoli only). Kept under the name CITIES for the `city` fields. */
export const CITIES = [
  'سوق الجمعة',
  'أبو سليم',
  'حي الأندلس',
  'عين زارة',
  'قصر بن غشير',
  'خلة الفرجان',
] as const;
export type City = (typeof CITIES)[number];

export const PERMISSIONS = [
  'view_dashboard',
  'manage_accounts',
  'manage_license_requests',
  'view_criminal_check',
  'manage_exams',
  'manage_issuance',
  'suspend_documents',
  'view_violations',
  'manage_collections',
  'manage_incidents',
  'manage_laws',
  'manage_users',
  'manage_permissions',
  'view_reports',
  'manage_settings',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_IDS = [
  'SYSTEM_ADMIN',
  'LICENSE_OFFICER',
  'EXAM_OFFICER',
  'OPERATIONS_OFFICER',
  'FINANCE_OFFICER',
  'TRAFFIC_OFFICER',
] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export const STAFF_KINDS = ['OFFICER', 'EMPLOYEE'] as const;
export type StaffKind = (typeof STAFF_KINDS)[number];

export const STAFF_STATUSES = ['ACTIVE', 'SUSPENDED'] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

/** Operational state of a patrol unit (drives automatic dispatch). */
export const UNIT_STATUSES = ['AVAILABLE', 'BUSY', 'OFF_DUTY'] as const;
export type UnitStatus = (typeof UNIT_STATUSES)[number];

export const CORRECTION_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type CorrectionStatus = (typeof CORRECTION_STATUSES)[number];

export const CRIMINAL_RESULTS = ['CLEAR', 'HAS_RECORD'] as const;
export type CriminalResult = (typeof CRIMINAL_RESULTS)[number];

export const REPORT_TYPES = ['LICENSE_REQUESTS', 'EXAM_RESULTS', 'VIOLATIONS', 'INCIDENTS', 'ISSUED_LICENSES'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];
