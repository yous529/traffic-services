import type {
  AccountStatus,
  City,
  CriminalResult,
  DocumentStatus,
  ExamResult,
  ExamType,
  FileType,
  Gender,
  IncidentStatus,
  LicenseCategory,
  Permission,
  ReportType,
  RequestStatus,
  RequestType,
  RoleId,
  StaffKind,
  StaffStatus,
  ViolationStatus,
  UnitStatus,
  CorrectionStatus,
} from './enums';

/** Dates are ISO `YYYY-MM-DD`, times `HH:mm` (24h), timestamps full ISO strings. */
export type IsoDate = string;
export type IsoDateTime = string;
export type Time24 = string;

export interface PersonName {
  first: string;
  father: string;
  grandfather: string;
  family: string;
}

export interface CitizenProfile {
  id: string;
  name: PersonName;
  nationalId: string;
  gender: Gender;
  phone: string;
  birthDate: IsoDate;
  city: City;
  photoUrl: string;
}

export interface AccountRequest extends CitizenProfile {
  requestNo: string;
  status: AccountStatus;
  createdAt: IsoDateTime;
  rejectionReason?: string;
  /** Why the account is suspended (e.g. overdue unpaid violations). */
  suspensionReason?: string;
}

export interface AccountRequestDetail extends AccountRequest {
  duplicateNationalId: boolean;
  duplicatePhone: boolean;
}

export interface RequestDocument {
  type: FileType;
  url: string;
  issueDate?: IsoDate;
  certificateNumber?: string;
}

export interface CriminalReview {
  result: CriminalResult;
  note?: string;
  reviewedBy: string;
  reviewedAt: IsoDateTime;
}

export interface StatusHistoryEntry {
  status: RequestStatus;
  at: IsoDateTime;
  by: string;
  note?: string;
}

export interface ExamBooking {
  id: string;
  requestId: string;
  slotId: string;
  type: ExamType;
  date: IsoDate;
  time: Time24;
  center: string;
  result?: ExamResult;
  resultAt?: IsoDateTime;
}

export interface LicenseRequest {
  id: string;
  requestNo: string;
  type: RequestType;
  category: LicenseCategory;
  status: RequestStatus;
  citizen: CitizenProfile;
  /** Four-part name as written in the passport (editable by the citizen). */
  passportName: PersonName;
  contactPhone: string;
  createdAt: IsoDateTime;
  documents: RequestDocument[];
  criminalReview?: CriminalReview;
  history: StatusHistoryEntry[];
  rejectionReason?: string;
  eyeExam?: ExamBooking;
  drivingExam?: ExamBooking;
  /** Set when the request waits for the administration to pick an exam slot. */
  pendingExamType?: ExamType;
  retryAvailableFrom?: IsoDate;
  scheduledIssueDate?: IsoDate;
  paperLicenseNumber?: string;
  renewedLicenseNo?: string;
  issuedDocumentId?: string;
}

export interface ExamSlot {
  id: string;
  type: ExamType;
  date: IsoDate;
  time: Time24;
  center: string;
  capacity: number;
  booked: number;
}

export interface PendingExamResult {
  booking: ExamBooking;
  request: Pick<LicenseRequest, 'id' | 'requestNo' | 'category' | 'type'>;
  citizenName: PersonName;
}

export interface AwaitingSlotItem {
  requestId: string;
  requestNo: string;
  category: LicenseCategory;
  examType: ExamType;
  citizenName: PersonName;
  availableFrom: IsoDate;
  isRetake: boolean;
  /** The citizen cancelled the previous appointment. */
  isPostponed?: boolean;
}

export type RecordResultOutcome =
  | { kind: 'EYE_PASS_BOOKED'; drivingDate: IsoDate; drivingTime: Time24 }
  | { kind: 'EYE_PASS_NO_SLOT' }
  | { kind: 'DRIVING_PASS'; issueDate: IsoDate }
  | { kind: 'FAILED'; retryFrom: IsoDate };

export interface LicenseDocument {
  id: string;
  licenseNo: string;
  category: LicenseCategory;
  citizen: CitizenProfile;
  issueDate: IsoDate;
  expiryDate: IsoDate;
  status: DocumentStatus;
  source: RequestType;
  requestNo: string;
  qrPayload: string;
  suspensionReason?: string;
}

export interface AwaitingIssuanceItem {
  requestId: string;
  requestNo: string;
  category: LicenseCategory;
  citizenName: PersonName;
  nationalId: string;
  drivingPassedAt: IsoDate;
  scheduledIssueDate: IsoDate;
}

export interface Violation {
  id: string;
  violationNo: string;
  citizenName: PersonName;
  nationalId: string;
  licenseNo?: string;
  plateNo?: string;
  articleNumber: number;
  articleTitle: string;
  amount: number;
  status: ViolationStatus;
  at: IsoDateTime;
  location: string;
  officerName: string;
}

export interface Payment {
  id: string;
  receiptNo: string;
  violationNo: string;
  citizenName: PersonName;
  amount: number;
  paidAt: IsoDateTime;
}

export interface ViolationSummary {
  totalCount: number;
  dueAmount: number;
  collectedAmount: number;
}

export interface Unit {
  id: string;
  name: string;
  /** Tripoli area the unit covers. */
  city: City;
  lat: number;
  lng: number;
  status: UnitStatus;
}

/** A unit ranked for an incident by the dispatch rule (status, then distance, then load). */
export interface DispatchCandidate {
  unitId: string;
  name: string;
  area: string;
  status: UnitStatus;
  distanceKm: number;
  openIncidents: number;
  /** The unit the rule would choose now. */
  recommended: boolean;
}

export interface AssignmentLogEntry {
  at: IsoDateTime;
  unitName: string;
  by: string;
  manual: boolean;
  /** Automatic: the rule that chose the unit. Manual: the operator's reason. */
  reason?: string;
  distanceKm?: number;
}

export interface Incident {
  id: string;
  incidentNo: string;
  description: string;
  hasInjuries: boolean;
  lat: number;
  lng: number;
  locationLabel: string;
  status: IncidentStatus;
  createdAt: IsoDateTime;
  reporterName: PersonName;
  reporterPhone: string;
  images: string[];
  assignedUnitId?: string;
  assignedUnitName?: string;
  distanceKm?: number;
  assignmentLog: AssignmentLogEntry[];
}

export interface LawArticle {
  id: string;
  number: number;
  topic: string;
  title: string;
  text: string;
  fine: number;
  active: boolean;
}

export type LawArticleInput = Omit<LawArticle, 'id' | 'active'>;

export interface StaffUser {
  id: string;
  fullName: string;
  username: string;
  employeeNo: string;
  kind: StaffKind;
  role: RoleId;
  unitId?: string;
  phone: string;
  status: StaffStatus;
}

export type StaffUserInput = Omit<StaffUser, 'id' | 'status'>;

/** Returned once by createStaff: the initial password to hand to the new user. */
export type CreatedStaffUser = StaffUser & { temporaryPassword?: string };

export type PermissionMatrix = Record<RoleId, Permission[]>;

export interface Session {
  token: string;
  user: StaffUser;
  permissions: Permission[];
}

export interface SmsTemplate {
  id: string;
  title: string;
  body: string;
}

export interface Settings {
  licenseValidityYears: number;
  minAgeA: number;
  minAgeB: number;
  retestWaitDays: number;
  criminalCertValidityDays: number;
  birthCertValidityDays: number;
  emergencyNumber: string;
  contactNumber: string;
  /** Days after which an unpaid violation counts as overdue. */
  paymentGraceDays: number;
  smsTemplates: SmsTemplate[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  at: IsoDateTime;
  read: boolean;
  link: string;
}

export interface DashboardData {
  pendingAccounts: number;
  underReview: { NEW: number; RENEWAL: number; CONVERSION: number };
  examsToday: number;
  awaitingIssuance: number;
  unpaidViolationsAmount: number;
  openIncidents: number;
  requestsByDay: { date: IsoDate; NEW: number; RENEWAL: number; CONVERSION: number }[];
  passRates: { type: ExamType; rate: number }[];
  violationsByType: { title: string; count: number }[];
  latestRequests: LicenseRequest[];
}

export interface NavCounts {
  accounts: number;
  licenses: number;
  exams: number;
  issuance: number;
  violations: number;
  incidents: number;
}

export interface ReportParams {
  type: ReportType;
  from: IsoDate;
  to: IsoDate;
  city?: City;
  category?: LicenseCategory;
}

export interface ReportResult {
  /** When set, the `label` column holds raw enum values the UI must translate. */
  labelEnum?: 'requestType' | 'examType' | 'incidentStatus';
  columns: ('label' | 'count' | 'amount' | 'share' | 'pass' | 'fail' | 'absent')[];
  rows: Record<string, string | number>[];
  chart: { label: string; value: number }[];
}

/* ---------- list paging ---------- */

export type SortDirection = 'asc' | 'desc';

export interface ListParams {
  page: number;
  pageSize: number;
  search?: string;
  sortBy?: string;
  sortDir?: SortDirection;
  filters?: Record<string, string | undefined>;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const PAGE_SIZE = 25;

/* ---------- collections ---------- */

export interface OverdueCitizen {
  citizenId: string;
  name: PersonName;
  nationalId: string;
  phone: string;
  overdueCount: number;
  overdueAmount: number;
  oldestAt: IsoDateTime;
  accountStatus: AccountStatus;
  suspensionReason?: string;
}

export interface OverdueList {
  graceDays: number;
  items: OverdueCitizen[];
}

/* ---------- identity corrections ---------- */

export interface ProfileCorrection {
  id: string;
  citizenId: string;
  status: CorrectionStatus;
  reason: string;
  createdAt: IsoDateTime;
  current: { name: PersonName; nationalId: string; birthDate: IsoDate };
  requested: { name?: PersonName; nationalId?: string; birthDate?: IsoDate };
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: IsoDateTime;
}
