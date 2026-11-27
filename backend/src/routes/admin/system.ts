import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { principalOf, requirePermission } from '../../context.js';
import type { Db } from '../../db.js';
import { adminNotification, adminRequest, requestInclude } from '../../dto.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { addDays, businessRange, isoOfInstant, isoToDate, todayIso } from '../../lib/dates.js';
import { AppError } from '../../lib/errors.js';
import { isoDateParam } from '../../lib/paging.js';
import { money } from '../../lib/util.js';
import { settingsOf } from '../../services/licensing.js';
import { audit } from '../../services/notify.js';

const REQUEST_TYPES = ['NEW', 'RENEWAL', 'CONVERSION'] as const;
const EXAM_TYPES = ['EYE', 'DRIVING'] as const;
const INCIDENT_STATUSES = ['NEW', 'IN_PROGRESS', 'CLOSED'] as const;

const share = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 1000) / 10);

const reportParams = z.object({
  type: z.enum(['LICENSE_REQUESTS', 'EXAM_RESULTS', 'VIOLATIONS', 'INCIDENTS', 'ISSUED_LICENSES']),
  from: isoDateParam,
  to: isoDateParam,
  city: z.string().max(40).optional(),
  category: z.enum(['A', 'B']).optional(),
});
type ReportParams = z.infer<typeof reportParams>;

interface ReportResult {
  labelEnum?: 'requestType' | 'examType' | 'incidentStatus';
  columns: ('label' | 'count' | 'amount' | 'share' | 'pass' | 'fail' | 'absent')[];
  rows: Record<string, string | number>[];
  chart: { label: string; value: number }[];
}

/** Report aggregation in SQL (GROUP BY); only the grouped rows reach Node. Port of the admin mock. */
async function runReport(db: Db, p: ReportParams): Promise<ReportResult> {
  if (p.from > p.to) throw new AppError('VALIDATION', 'invalid input', undefined, { to: 'before from' });
  const range = businessRange(p.from, p.to);
  const dateRange = { gte: isoToDate(p.from), lte: isoToDate(p.to) };
  const countOf = <K extends string>(groups: { key: K; n: number }[], key: K) => groups.find((g) => g.key === key)?.n ?? 0;

  switch (p.type) {
    case 'LICENSE_REQUESTS': {
      const groups = await db.licenseRequest.groupBy({
        by: ['type'],
        where: { createdAt: range, ...(p.category ? { category: p.category } : {}), ...(p.city ? { citizen: { city: p.city } } : {}) },
        _count: { _all: true },
      });
      const g = groups.map((x) => ({ key: x.type, n: x._count._all }));
      const total = g.reduce((s, x) => s + x.n, 0);
      return {
        labelEnum: 'requestType',
        columns: ['label', 'count', 'share'],
        rows: REQUEST_TYPES.map((t) => ({ label: t, count: countOf(g, t), share: share(countOf(g, t), total) })),
        chart: REQUEST_TYPES.map((t) => ({ label: t, value: countOf(g, t) })),
      };
    }
    case 'EXAM_RESULTS': {
      const groups = await db.examBooking.groupBy({ by: ['type', 'result'], where: { result: { not: null }, slot: { date: dateRange } }, _count: { _all: true } });
      const n = (type: string, result: string) => groups.find((x) => x.type === type && x.result === result)?._count._all ?? 0;
      const rows = EXAM_TYPES.map((t) => {
        const pass = n(t, 'PASS');
        const total = pass + n(t, 'FAIL') + n(t, 'ABSENT');
        return { label: t, pass, fail: n(t, 'FAIL'), absent: n(t, 'ABSENT'), share: share(pass, total) };
      });
      return { labelEnum: 'examType', columns: ['label', 'pass', 'fail', 'absent', 'share'], rows, chart: rows.map((r) => ({ label: r.label, value: r.share })) };
    }
    case 'VIOLATIONS': {
      const groups = await db.violation.groupBy({
        by: ['articleId'],
        where: { at: range, ...(p.city ? { locationLabel: { startsWith: p.city } } : {}) },
        _count: { _all: true },
        _sum: { amount: true },
      });
      const articles = await db.lawArticle.findMany({ where: { id: { in: groups.map((g) => g.articleId) } }, select: { id: true, title: true } });
      const total = groups.reduce((s, g) => s + g._count._all, 0);
      const sorted = groups
        .map((g) => ({ label: articles.find((a) => a.id === g.articleId)?.title ?? '', count: g._count._all, amount: money(g._sum.amount ?? 0) }))
        .sort((a, b) => b.count - a.count);
      return {
        columns: ['label', 'count', 'amount', 'share'],
        rows: sorted.map((r) => ({ ...r, share: share(r.count, total) })),
        chart: sorted.slice(0, 8).map((r) => ({ label: r.label, value: r.count })),
      };
    }
    case 'INCIDENTS': {
      const groups = await db.incident.groupBy({
        by: ['status'],
        where: { createdAt: range, ...(p.city ? { locationLabel: { startsWith: p.city } } : {}) },
        _count: { _all: true },
      });
      const g = groups.map((x) => ({ key: x.status, n: x._count._all }));
      const total = g.reduce((s, x) => s + x.n, 0);
      return {
        labelEnum: 'incidentStatus',
        columns: ['label', 'count', 'share'],
        rows: INCIDENT_STATUSES.map((s) => ({ label: s, count: countOf(g, s), share: share(countOf(g, s), total) })),
        chart: INCIDENT_STATUSES.map((s) => ({ label: s, value: countOf(g, s) })),
      };
    }
    case 'ISSUED_LICENSES': {
      const groups = await db.licenseDocument.groupBy({
        by: ['source'],
        where: { issueDate: dateRange, ...(p.category ? { category: p.category } : {}), ...(p.city ? { citizen: { city: p.city } } : {}) },
        _count: { _all: true },
      });
      const g = groups.map((x) => ({ key: x.source, n: x._count._all }));
      const total = g.reduce((s, x) => s + x.n, 0);
      return {
        labelEnum: 'requestType',
        columns: ['label', 'count', 'share'],
        rows: REQUEST_TYPES.map((t) => ({ label: t, count: countOf(g, t), share: share(countOf(g, t), total) })),
        chart: REQUEST_TYPES.map((t) => ({ label: t, value: countOf(g, t) })),
      };
    }
  }
}

const LABELS: Record<string, string> = {
  NEW: 'جديد',
  RENEWAL: 'تجديد',
  CONVERSION: 'تحويل',
  EYE: 'امتحان النظر',
  DRIVING: 'امتحان القيادة',
  IN_PROGRESS: 'قيد المعالجة',
  CLOSED: 'مغلق',
};
const COLUMN_TITLES: Record<string, string> = { label: 'البند', count: 'العدد', amount: 'المبلغ (د.ل)', share: 'النسبة %', pass: 'ناجح', fail: 'راسب', absent: 'غائب' };

function labelOf(result: ReportResult, value: string | number): string {
  if (!result.labelEnum) return String(value);
  if (result.labelEnum === 'incidentStatus' && value === 'NEW') return 'جديد';
  return LABELS[String(value)] ?? String(value);
}

const csvCell = (v: string | number) => {
  const s = String(v);
  // Neutralise spreadsheet formulas (CSV injection) and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const adminSystemRoutes: FastifyPluginAsyncZod = async (app) => {
  const { db, files } = app.ctx;

  /* -------------------------------------------------------------- settings */

  const settingsBody = z.object({
    licenseValidityYears: z.number().int().min(1).max(20),
    minAgeA: z.number().int().min(16).max(30),
    minAgeB: z.number().int().min(16).max(30),
    retestWaitDays: z.number().int().min(0).max(90),
    criminalCertValidityDays: z.number().int().min(1).max(3650),
    birthCertValidityDays: z.number().int().min(1).max(3650),
    emergencyNumber: z.string().trim().regex(/^\d{3,12}$/),
    contactNumber: z.string().trim().regex(/^\d{6,12}$/),
    paymentGraceDays: z.number().int().min(1).max(365),
    smsTemplates: z.array(z.object({ id: z.string().max(40), title: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(500) })).max(20),
  });

  async function fullSettings() {
    const [s, templates] = await Promise.all([settingsOf(db), db.smsTemplate.findMany({ orderBy: { id: 'asc' } })]);
    const { id: _id, ...rest } = s;
    return { ...rest, smsTemplates: templates };
  }

  app.get('/settings', { preHandler: requirePermission('manage_settings'), schema: { tags: ['admin'] } }, fullSettings);

  app.put('/settings', { preHandler: requirePermission('manage_settings'), schema: { tags: ['admin'], body: settingsBody } }, async (request) => {
    const { smsTemplates, ...values } = request.body;
    if (values.minAgeB < values.minAgeA) throw new AppError('VALIDATION', 'invalid input', undefined, { minAgeB: 'must be at least minAgeA' });
    await db.$transaction(async (tx) => {
      await tx.settings.update({ where: { id: 1 }, data: values });
      for (const t of smsTemplates) {
        await tx.smsTemplate.upsert({ where: { id: t.id }, create: t, update: { title: t.title, body: t.body } });
      }
      await audit(tx, principalOf(request).staff.id, 'settings.update', 'Settings', '1', values);
    });
    return fullSettings();
  });

  /* ------------------------------------------------------- dashboard & counts */

  app.get('/dashboard', { preHandler: requirePermission('view_dashboard'), schema: { tags: ['admin'] } }, async (request) => {
    const today = todayIso();
    const todayDate = isoToDate(today);
    const since = addDays(today, -29);
    const [pendingAccounts, underReview, examsToday, awaitingIssuance, unpaid, openIncidents, byDay, pass, byArticle, latest] = await Promise.all([
      db.citizen.count({ where: { status: 'PENDING' } }),
      db.licenseRequest.groupBy({ by: ['type'], where: { status: 'UNDER_REVIEW' }, _count: { _all: true } }),
      db.examBooking.count({ where: { slot: { date: todayDate } } }),
      db.licenseRequest.count({ where: { status: 'AWAITING_ISSUANCE' } }),
      db.violation.aggregate({ where: { status: 'UNPAID' }, _sum: { amount: true } }),
      db.incident.count({ where: { status: { not: 'CLOSED' } } }),
      db.licenseRequest.findMany({ where: { createdAt: { gte: businessRange(since, today).gte } }, select: { createdAt: true, type: true } }),
      db.examBooking.groupBy({ by: ['type', 'result'], where: { result: { not: null } }, _count: { _all: true } }),
      db.violation.groupBy({ by: ['articleId'], _count: { _all: true }, orderBy: { _count: { articleId: 'desc' } }, take: 6 }),
      db.licenseRequest.findMany({ include: requestInclude, orderBy: { createdAt: 'desc' }, take: 10 }),
    ]);
    const titles = await db.lawArticle.findMany({ where: { id: { in: byArticle.map((g) => g.articleId) } }, select: { id: true, title: true } });
    const ur = { NEW: 0, RENEWAL: 0, CONVERSION: 0 };
    for (const g of underReview) ur[g.type] = g._count._all;
    const requestsByDay = Array.from({ length: 30 }, (_, i) => {
      const date = addDays(since, i);
      const day = { date, NEW: 0, RENEWAL: 0, CONVERSION: 0 };
      for (const row of byDay) if (isoOfInstant(row.createdAt) === date) day[row.type] += 1;
      return day;
    });
    const n = (type: string, result?: string) => pass.filter((g) => g.type === type && (!result || g.result === result)).reduce((s, g) => s + g._count._all, 0);
    const canSeeCriminal = principalOf(request).permissions.has('view_criminal_check');
    return {
      pendingAccounts,
      underReview: ur,
      examsToday,
      awaitingIssuance,
      unpaidViolationsAmount: money(unpaid._sum.amount ?? 0),
      openIncidents,
      requestsByDay,
      passRates: EXAM_TYPES.map((type) => ({ type, rate: share(n(type, 'PASS'), n(type)) })),
      violationsByType: byArticle.map((g) => ({ title: titles.find((t) => t.id === g.articleId)?.title ?? '', count: g._count._all })),
      latestRequests: latest.map((r) => adminRequest(r, files, canSeeCriminal)),
    };
  });

  app.get('/nav-counts', { schema: { tags: ['admin'], summary: 'Badge counts for the side navigation' } }, async () => {
    const today = isoToDate(todayIso());
    const waitingSlot: Prisma.LicenseRequestWhereInput = {
      pendingExamType: { not: null },
      OR: [{ retryAvailableFrom: null }, { retryAvailableFrom: { lte: today } }],
    };
    const [accounts, licenses, pendingResults, awaiting, issuance, incidents] = await Promise.all([
      db.citizen.count({ where: { status: 'PENDING' } }),
      db.licenseRequest.count({ where: { status: 'UNDER_REVIEW' } }),
      db.examBooking.count({
        where: { result: null, slot: { date: { lte: today } }, request: { status: { in: ['EYE_EXAM_SCHEDULED', 'DRIVING_EXAM_SCHEDULED'] }, pendingExamType: null } },
      }),
      db.licenseRequest.count({ where: waitingSlot }),
      db.licenseRequest.count({ where: { status: 'AWAITING_ISSUANCE' } }),
      db.incident.count({ where: { status: 'NEW' } }),
    ]);
    return { accounts, licenses, exams: pendingResults + awaiting, issuance, violations: 0, incidents };
  });

  /* ---------------------------------------------------------------- reports */

  const reports = requirePermission('view_reports');

  app.post('/reports/run', { preHandler: reports, schema: { tags: ['admin'], body: reportParams } }, async (request) => runReport(db, request.body));

  app.get(
    '/reports/export',
    {
      preHandler: reports,
      schema: {
        tags: ['admin'],
        summary: 'Download a report: EXCEL → CSV (UTF-8, opens in Excel); PDF → printable HTML page',
        querystring: reportParams.extend({ format: z.enum(['PDF', 'EXCEL']) }),
      },
    },
    async (request, reply) => {
      const { format, ...params } = request.query;
      const result = await runReport(db, params);
      const head = result.columns.map((c) => COLUMN_TITLES[c] ?? c);
      const body = result.rows.map((row) => result.columns.map((c) => (c === 'label' ? labelOf(result, row[c] ?? '') : (row[c] ?? ''))));
      const name = `report-${params.type.toLowerCase()}-${params.from}-${params.to}`;
      if (format === 'EXCEL') {
        const csv = '﻿' + [head, ...body].map((r) => r.map(csvCell).join(',')).join('\r\n');
        return reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', `attachment; filename="${name}.csv"`).send(csv);
      }
      const esc = (s: string | number) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
      const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(name)}</title>
<style>body{font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif;margin:32px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:6px 10px;text-align:right}th{background:#eee}</style></head>
<body><h1>تقرير ${esc(params.from.split('-').reverse().join('/'))} — ${esc(params.to.split('-').reverse().join('/'))}</h1>
<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
<script>window.print()</script></body></html>`;
      return reply
        .header('content-type', 'text/html; charset=utf-8')
        .header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'")
        .header('content-disposition', `inline; filename="${name}.html"`)
        .send(html);
    },
  );

  /* ---------------------------------------------------------- notifications */

  app.get('/notifications', { schema: { tags: ['admin'] } }, async (request) => {
    const rows = await db.notification.findMany({ where: { staffId: principalOf(request).staff.id }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.map(adminNotification);
  });

  app.post('/notifications/:id/read', { schema: { tags: ['admin'], params: z.object({ id: z.string().max(64) }) } }, async (request, reply) => {
    await db.notification.updateMany({ where: { id: request.params.id, staffId: principalOf(request).staff.id, readAt: null }, data: { readAt: new Date() } });
    return reply.status(204).send();
  });

  app.post('/notifications/read-all', { schema: { tags: ['admin'] } }, async (request, reply) => {
    await db.notification.updateMany({ where: { staffId: principalOf(request).staff.id, readAt: null }, data: { readAt: new Date() } });
    return reply.status(204).send();
  });
};
