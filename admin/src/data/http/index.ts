/**
 * REST implementation of the repository contracts against the traffic API
 * (backend/, routes under /api/v1/admin). Response shapes already match
 * src/domain/models.ts, so most calls are a straight pass-through.
 */
import type { Repositories } from '../repositories';
import { ApiError } from '../errors';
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
  LawArticle,
  LicenseDocument,
  LicenseRequest,
  NavCounts,
  Page,
  Payment,
  PendingExamResult,
  PermissionMatrix,
  RecordResultOutcome,
  ReportResult,
  Session,
  Settings,
  StaffUser,
  Unit,
  Violation,
  ViolationSummary,
} from '../../domain/models';
import { createHttpClient, listQuery, readToken, storeToken } from './client';

export function createHttpRepositories(baseUrl: string): Repositories {
  const http = createHttpClient(`${baseUrl.replace(/\/$/, '')}/api/v1/admin`);

  return {
    auth: {
      async login(username, password) {
        const session = await http.post<Session>('/auth/login', { username, password });
        storeToken(session.token);
        return session;
      },
      async logout() {
        try {
          await http.post('/auth/logout');
        } finally {
          storeToken(null);
        }
      },
      async currentSession() {
        if (!readToken()) return null;
        try {
          return await http.get<Session>('/auth/session');
        } catch (error) {
          if (error instanceof ApiError && (error.code === 'UNAUTHORIZED' || error.code === 'NO_ACCESS')) {
            storeToken(null);
            return null;
          }
          throw error;
        }
      },
    },

    users: {
      listAccountRequests: (params) => http.get<Page<AccountRequest>>('/accounts', listQuery(params)),
      getAccountRequest: (id) => http.get<AccountRequestDetail>(`/accounts/${encodeURIComponent(id)}`),
      approveAccount: (id) => http.post(`/accounts/${encodeURIComponent(id)}/approve`),
      rejectAccount: (id, reason) => http.post(`/accounts/${encodeURIComponent(id)}/reject`, { reason }),
      listStaff: (params) => http.get<Page<StaffUser>>('/staff', listQuery(params)),
      createStaff: (input) => http.post<CreatedStaffUser>('/staff', input),
      updateStaff: (id, input) => http.put<StaffUser>(`/staff/${encodeURIComponent(id)}`, input),
      setStaffStatus: (id, status) => http.post(`/staff/${encodeURIComponent(id)}/status`, { status }),
      listUnits: () => http.get<Unit[]>('/units'),
      getPermissionMatrix: () => http.get<PermissionMatrix>('/permissions'),
      setPermission: (role, permission, enabled) => http.put<PermissionMatrix>('/permissions', { role, permission, enabled }),
      listCorrections: (status) => http.get<ProfileCorrection[]>('/corrections', { status }),
      approveCorrection: (id) => http.post<ProfileCorrection>(`/corrections/${encodeURIComponent(id)}/approve`),
      rejectCorrection: (id, reason) => http.post<ProfileCorrection>(`/corrections/${encodeURIComponent(id)}/reject`, { reason }),
    },

    licenseRequests: {
      list: (params) => http.get<Page<LicenseRequest>>('/license-requests', listQuery(params)),
      get: (id) => http.get<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}`),
      saveCriminalReview: (id, result, note) =>
        http.post<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}/criminal-review`, { result, ...(note?.trim() ? { note: note.trim() } : {}) }),
      approveNewWithEyeExam: (id, slotId) => http.post<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}/approve-eye-exam`, { slotId }),
      approveRenewal: (id) => http.post<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}/approve-renewal`),
      activateConversion: (id) => http.post<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}/activate-conversion`),
      reject: (id, reason) => http.post<LicenseRequest>(`/license-requests/${encodeURIComponent(id)}/reject`, { reason }),
    },

    exams: {
      listSlots: (from, to) => http.get<ExamSlot[]>('/exam-slots', { from, to }),
      listCenters: () => http.get<string[]>('/exam-centers'),
      listAvailableSlots: (type, from) => http.get<ExamSlot[]>('/exam-slots/available', { type, from }),
      createSlot: (input) => http.post<ExamSlot>('/exam-slots', input),
      listAwaitingSlot: () => http.get<AwaitingSlotItem[]>('/exams/awaiting-slot'),
      listPendingResults: () => http.get<PendingExamResult[]>('/exams/pending-results'),
      assignSlot: (requestId, slotId) => http.post('/exams/assign', { requestId, slotId }),
      recordResult: (bookingId, result) => http.post<RecordResultOutcome>(`/exam-bookings/${encodeURIComponent(bookingId)}/result`, { result }),
    },

    documents: {
      listAwaitingIssuance: (params) => http.get<Page<AwaitingIssuanceItem>>('/issuance/awaiting', listQuery(params)),
      listIssued: (params) => http.get<Page<LicenseDocument>>('/documents', listQuery(params)),
      get: (id) => http.get<LicenseDocument>(`/documents/${encodeURIComponent(id)}`),
      suspend: (id, reason) => http.post<LicenseDocument>(`/documents/${encodeURIComponent(id)}/suspend`, { reason }),
    },

    violations: {
      summary: () => http.get<ViolationSummary>('/violations/summary'),
      listViolations: (params) => http.get<Page<Violation>>('/violations', listQuery(params)),
      listPayments: (params) => http.get<Page<Payment>>('/payments', listQuery(params)),
      overdue: () => http.get<OverdueList>('/collections/overdue'),
      suspendForNonPayment: (citizenId, note) => http.post(`/collections/${encodeURIComponent(citizenId)}/suspend`, note ? { note } : {}),
      reinstate: (citizenId) => http.post(`/collections/${encodeURIComponent(citizenId)}/reinstate`),
    },

    incidents: {
      list: () => http.get<Incident[]>('/incidents'),
      get: (id) => http.get<Incident>(`/incidents/${encodeURIComponent(id)}`),
      candidates: (id) => http.get<DispatchCandidate[]>(`/incidents/${encodeURIComponent(id)}/candidates`),
      reassign: (id, unitId, reason) => http.post<Incident>(`/incidents/${encodeURIComponent(id)}/reassign`, { unitId, reason }),
      setUnitStatus: (unitId, status) => http.put<Unit>(`/units/${encodeURIComponent(unitId)}/status`, { status }),
    },

    laws: {
      list: (params) => http.get<Page<LawArticle>>('/laws', listQuery(params)),
      create: (input) => http.post<LawArticle>('/laws', input),
      update: (id, input) => http.put<LawArticle>(`/laws/${encodeURIComponent(id)}`, input),
      setActive: (id, active) => http.post<LawArticle>(`/laws/${encodeURIComponent(id)}/active`, { active }),
    },

    settings: {
      get: () => http.get<Settings>('/settings'),
      update: (settings) => http.put<Settings>('/settings', settings),
    },

    reports: {
      dashboard: () => http.get<DashboardData>('/dashboard'),
      navCounts: () => http.get<NavCounts>('/nav-counts'),
      run: (params) => http.post<ReportResult>('/reports/run', params),
      async export(params, format) {
        const res = await http.raw('/reports/export', { ...params, format });
        const blob = await res.blob();
        const href = URL.createObjectURL(blob);
        if (format === 'PDF') {
          // Printable HTML page: the browser's print dialog saves it as PDF.
          window.open(href, '_blank', 'noopener');
        } else {
          const a = document.createElement('a');
          a.href = href;
          a.download = `report-${params.type.toLowerCase()}-${params.from}-${params.to}.csv`;
          a.click();
        }
        setTimeout(() => URL.revokeObjectURL(href), 60_000);
      },
    },

    notifications: {
      list: () => http.get<AppNotification[]>('/notifications'),
      markRead: (id) => http.post(`/notifications/${encodeURIComponent(id)}/read`),
      markAllRead: () => http.post('/notifications/read-all'),
    },
  };
}
