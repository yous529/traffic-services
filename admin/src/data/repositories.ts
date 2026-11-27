/**
 * Repository contracts (spec §0.6). Screens depend only on these interfaces;
 * the mock implementation lives in ./mock and a real HTTP one can replace it
 * in ./index.ts without touching any screen.
 */
import type { CorrectionStatus, CriminalResult, ExamType, Permission, RoleId, StaffStatus, UnitStatus } from '../domain/enums';
import type {
  AccountRequest,
  AccountRequestDetail,
  AppNotification,
  AwaitingIssuanceItem,
  AwaitingSlotItem,
  CreatedStaffUser,
  DispatchCandidate,
  OverdueList,
  ProfileCorrection,
  DashboardData,
  ExamSlot,
  Incident,
  IsoDate,
  LawArticle,
  LawArticleInput,
  LicenseDocument,
  LicenseRequest,
  ListParams,
  NavCounts,
  Page,
  Payment,
  PendingExamResult,
  PermissionMatrix,
  RecordResultOutcome,
  ReportParams,
  ReportResult,
  Session,
  Settings,
  StaffUser,
  StaffUserInput,
  Time24,
  Unit,
  Violation,
  ViolationSummary,
} from '../domain/models';
import type { ExamResult } from '../domain/enums';

export interface AuthRepository {
  login(username: string, password: string): Promise<Session>;
  logout(): Promise<void>;
  /** Returns the current session (with permissions recomputed from the matrix) or null. */
  currentSession(): Promise<Session | null>;
}

export interface UserRepository {
  listAccountRequests(params: ListParams): Promise<Page<AccountRequest>>;
  getAccountRequest(id: string): Promise<AccountRequestDetail>;
  approveAccount(id: string): Promise<void>;
  rejectAccount(id: string, reason: string): Promise<void>;

  listStaff(params: ListParams): Promise<Page<StaffUser>>;
  createStaff(input: StaffUserInput): Promise<CreatedStaffUser>;
  updateStaff(id: string, input: StaffUserInput): Promise<StaffUser>;
  setStaffStatus(id: string, status: StaffStatus): Promise<void>;
  listUnits(): Promise<Unit[]>;
  getPermissionMatrix(): Promise<PermissionMatrix>;
  setPermission(role: RoleId, permission: Permission, enabled: boolean): Promise<PermissionMatrix>;
  listCorrections(status?: CorrectionStatus): Promise<ProfileCorrection[]>;
  approveCorrection(id: string): Promise<ProfileCorrection>;
  rejectCorrection(id: string, reason: string): Promise<ProfileCorrection>;
}

export interface LicenseRequestRepository {
  list(params: ListParams): Promise<Page<LicenseRequest>>;
  get(id: string): Promise<LicenseRequest>;
  saveCriminalReview(id: string, result: CriminalResult, note?: string): Promise<LicenseRequest>;
  approveNewWithEyeExam(id: string, slotId: string): Promise<LicenseRequest>;
  approveRenewal(id: string): Promise<LicenseRequest>;
  activateConversion(id: string): Promise<LicenseRequest>;
  reject(id: string, reason: string): Promise<LicenseRequest>;
}

export interface ExamRepository {
  listSlots(from: IsoDate, to: IsoDate): Promise<ExamSlot[]>;
  listCenters(): Promise<string[]>;
  /** Slots of a type with free capacity, on or after `from`. */
  listAvailableSlots(type: ExamType, from: IsoDate): Promise<ExamSlot[]>;
  createSlot(input: { type: ExamType; date: IsoDate; time: Time24; center: string; capacity: number }): Promise<ExamSlot>;
  listAwaitingSlot(): Promise<AwaitingSlotItem[]>;
  listPendingResults(): Promise<PendingExamResult[]>;
  assignSlot(requestId: string, slotId: string): Promise<void>;
  recordResult(bookingId: string, result: ExamResult): Promise<RecordResultOutcome>;
}

export interface DocumentRepository {
  listAwaitingIssuance(params: ListParams): Promise<Page<AwaitingIssuanceItem>>;
  listIssued(params: ListParams): Promise<Page<LicenseDocument>>;
  get(id: string): Promise<LicenseDocument>;
  suspend(id: string, reason: string): Promise<LicenseDocument>;
}

export interface ViolationRepository {
  summary(): Promise<ViolationSummary>;
  listViolations(params: ListParams): Promise<Page<Violation>>;
  listPayments(params: ListParams): Promise<Page<Payment>>;
  /** Citizens with unpaid violations older than the grace period. */
  overdue(): Promise<OverdueList>;
  suspendForNonPayment(citizenId: string, note?: string): Promise<void>;
  reinstate(citizenId: string): Promise<void>;
}

export interface IncidentRepository {
  list(): Promise<Incident[]>;
  get(id: string): Promise<Incident>;
  /** Units ranked by the automatic dispatch rule for this incident. */
  candidates(id: string): Promise<DispatchCandidate[]>;
  /** Overrides the automatic assignment; the reason is mandatory and logged. */
  reassign(id: string, unitId: string, reason: string): Promise<Incident>;
  setUnitStatus(unitId: string, status: UnitStatus): Promise<Unit>;
}

export interface LawRepository {
  list(params: ListParams): Promise<Page<LawArticle>>;
  create(input: LawArticleInput): Promise<LawArticle>;
  update(id: string, input: LawArticleInput): Promise<LawArticle>;
  setActive(id: string, active: boolean): Promise<LawArticle>;
}

export interface SettingsRepository {
  get(): Promise<Settings>;
  update(settings: Settings): Promise<Settings>;
}

export interface ReportRepository {
  dashboard(): Promise<DashboardData>;
  navCounts(): Promise<NavCounts>;
  run(params: ReportParams): Promise<ReportResult>;
  export(params: ReportParams, format: 'PDF' | 'EXCEL'): Promise<void>;
}

export interface NotificationRepository {
  list(): Promise<AppNotification[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
}

export interface Repositories {
  auth: AuthRepository;
  users: UserRepository;
  licenseRequests: LicenseRequestRepository;
  exams: ExamRepository;
  documents: DocumentRepository;
  violations: ViolationRepository;
  incidents: IncidentRepository;
  laws: LawRepository;
  settings: SettingsRepository;
  reports: ReportRepository;
  notifications: NotificationRepository;
}
