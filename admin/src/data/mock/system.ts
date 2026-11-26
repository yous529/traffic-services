import type { NotificationRepository, ReportRepository, SettingsRepository } from '../repositories';
import type { DashboardData, ReportResult } from '../../domain/models';
import { EXAM_TYPES, INCIDENT_STATUSES, REQUEST_TYPES } from '../../domain/enums';
import { addDays, todayIso } from '../../lib/format';
import { ApiError } from '../errors';
import { simulate } from './config';
import { findOr404, processScheduled, type MockDb } from './db';

const share = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 1000) / 10);

export function createSettingsRepository(db: MockDb): SettingsRepository {
  return {
    get: () => simulate(() => db.settings),
    update: (settings) =>
      simulate(() => {
        if (settings.licenseValidityYears < 1 || settings.minAgeA < 16 || settings.minAgeB < settings.minAgeA) {
          throw new ApiError('VALIDATION');
        }
        db.settings = settings;
        return db.settings;
      }),
  };
}

export function createReportRepository(db: MockDb): ReportRepository {
  const pendingResults = () => {
    const today = todayIso();
    return db.requests.filter((r) => {
      const current = r.status === 'EYE_EXAM_SCHEDULED' ? r.eyeExam : r.status === 'DRIVING_EXAM_SCHEDULED' ? r.drivingExam : undefined;
      return current && !current.result && current.date <= today;
    }).length;
  };

  return {
    dashboard: () =>
      simulate((): DashboardData => {
        processScheduled(db);
        const today = todayIso();
        const underReview = { NEW: 0, RENEWAL: 0, CONVERSION: 0 };
        db.requests.filter((r) => r.status === 'UNDER_REVIEW').forEach((r) => (underReview[r.type] += 1));
        const requestsByDay = Array.from({ length: 30 }, (_, i) => {
          const date = addDays(today, i - 29);
          const day = { date, NEW: 0, RENEWAL: 0, CONVERSION: 0 };
          db.requests.filter((r) => r.createdAt.slice(0, 10) === date).forEach((r) => (day[r.type] += 1));
          return day;
        });
        const passRates = EXAM_TYPES.map((type) => {
          const graded = db.bookings.filter((b) => b.type === type && b.result);
          return { type, rate: share(graded.filter((b) => b.result === 'PASS').length, graded.length) };
        });
        const byTitle = new Map<string, number>();
        db.violations.forEach((v) => byTitle.set(v.articleTitle, (byTitle.get(v.articleTitle) ?? 0) + 1));
        const violationsByType = [...byTitle.entries()]
          .map(([title, count]) => ({ title, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6);
        return {
          pendingAccounts: db.accounts.filter((a) => a.status === 'PENDING').length,
          underReview,
          examsToday: db.bookings.filter((b) => b.date === today && b.requestId !== 'archived').length,
          awaitingIssuance: db.requests.filter((r) => r.status === 'AWAITING_ISSUANCE').length,
          unpaidViolationsAmount: db.violations.filter((v) => v.status === 'UNPAID').reduce((s, v) => s + v.amount, 0),
          openIncidents: db.incidents.filter((i) => i.status !== 'CLOSED').length,
          requestsByDay,
          passRates,
          violationsByType,
          latestRequests: [...db.requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
        };
      }),

    navCounts: () =>
      simulate(() => {
        processScheduled(db);
        const today = todayIso();
        return {
          accounts: db.accounts.filter((a) => a.status === 'PENDING').length,
          licenses: db.requests.filter((r) => r.status === 'UNDER_REVIEW').length,
          exams: pendingResults() + db.requests.filter((r) => r.pendingExamType && (r.retryAvailableFrom ?? today) <= today).length,
          issuance: db.requests.filter((r) => r.status === 'AWAITING_ISSUANCE').length,
          violations: 0,
          incidents: db.incidents.filter((i) => i.status === 'NEW').length,
        };
      }),

    run: (params) =>
      simulate((): ReportResult => {
        if (params.from > params.to) throw new ApiError('VALIDATION');
        const inRange = (iso: string) => iso.slice(0, 10) >= params.from && iso.slice(0, 10) <= params.to;
        switch (params.type) {
          case 'LICENSE_REQUESTS': {
            const rows = db.requests.filter(
              (r) => inRange(r.createdAt) && (!params.city || r.citizen.city === params.city) && (!params.category || r.category === params.category),
            );
            return {
              labelEnum: 'requestType',
              columns: ['label', 'count', 'share'],
              rows: REQUEST_TYPES.map((type) => {
                const count = rows.filter((r) => r.type === type).length;
                return { label: type, count, share: share(count, rows.length) };
              }),
              chart: REQUEST_TYPES.map((type) => ({ label: type, value: rows.filter((r) => r.type === type).length })),
            };
          }
          case 'EXAM_RESULTS': {
            const graded = db.bookings.filter((b) => b.result && inRange(b.date));
            const rows = EXAM_TYPES.map((type) => {
              const ofType = graded.filter((b) => b.type === type);
              const pass = ofType.filter((b) => b.result === 'PASS').length;
              return {
                label: type,
                pass,
                fail: ofType.filter((b) => b.result === 'FAIL').length,
                absent: ofType.filter((b) => b.result === 'ABSENT').length,
                share: share(pass, ofType.length),
              };
            });
            return {
              labelEnum: 'examType',
              columns: ['label', 'pass', 'fail', 'absent', 'share'],
              rows,
              chart: rows.map((r) => ({ label: r.label, value: r.share })),
            };
          }
          case 'VIOLATIONS': {
            const rows = db.violations.filter((v) => inRange(v.at) && (!params.city || v.location.startsWith(params.city)));
            const grouped = new Map<string, { count: number; amount: number }>();
            rows.forEach((v) => {
              const g = grouped.get(v.articleTitle) ?? { count: 0, amount: 0 };
              g.count += 1;
              g.amount += v.amount;
              grouped.set(v.articleTitle, g);
            });
            const sorted = [...grouped.entries()].sort((a, b) => b[1].count - a[1].count);
            return {
              columns: ['label', 'count', 'amount', 'share'],
              rows: sorted.map(([label, g]) => ({ label, count: g.count, amount: g.amount, share: share(g.count, rows.length) })),
              chart: sorted.slice(0, 8).map(([label, g]) => ({ label, value: g.count })),
            };
          }
          case 'INCIDENTS': {
            const rows = db.incidents.filter((i) => inRange(i.createdAt) && (!params.city || i.locationLabel.startsWith(params.city)));
            return {
              labelEnum: 'incidentStatus',
              columns: ['label', 'count', 'share'],
              rows: INCIDENT_STATUSES.map((status) => {
                const count = rows.filter((i) => i.status === status).length;
                return { label: status, count, share: share(count, rows.length) };
              }),
              chart: INCIDENT_STATUSES.map((status) => ({ label: status, value: rows.filter((i) => i.status === status).length })),
            };
          }
          case 'ISSUED_LICENSES': {
            const rows = db.documents.filter(
              (d) => inRange(d.issueDate) && (!params.city || d.citizen.city === params.city) && (!params.category || d.category === params.category),
            );
            return {
              labelEnum: 'requestType',
              columns: ['label', 'count', 'share'],
              rows: REQUEST_TYPES.map((type) => {
                const count = rows.filter((d) => d.source === type).length;
                return { label: type, count, share: share(count, rows.length) };
              }),
              chart: REQUEST_TYPES.map((type) => ({ label: type, value: rows.filter((d) => d.source === type).length })),
            };
          }
        }
      }),

    export: () => simulate(() => undefined),
  };
}

export function createNotificationRepository(db: MockDb): NotificationRepository {
  return {
    list: () => simulate(() => [...db.notifications].sort((a, b) => b.at.localeCompare(a.at))),
    markRead: (id) =>
      simulate(() => {
        findOr404(db.notifications, id).read = true;
      }),
    markAllRead: () =>
      simulate(() => {
        db.notifications.forEach((n) => (n.read = true));
      }),
  };
}
