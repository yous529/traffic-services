import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarCheck, ClipboardList, FileBadge, Receipt, ShieldAlert, UserCheck } from 'lucide-react';
import { t } from '../../i18n';
import { colors, fontSize, layout } from '../../design/tokens';
import { formatDate, formatMoney, fullName } from '../../lib/format';
import { useRepositories } from '../../data';
import type { DashboardData, LicenseRequest } from '../../domain/models';
import { Card, KpiCard } from '../../components/ui/layout';
import { LoadingRegion, QueryState, SkeletonBlock } from '../../components/ui/states';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';

const axisTick = { fill: colors.textMuted, fontSize: Number.parseInt(fontSize.xs, 10) };
const chartHeight = Number.parseInt(layout.chartHeight, 10);
const TYPE_COLORS = { NEW: colors.primary, RENEWAL: colors.accent, CONVERSION: colors.police } as const;

function DashboardSkeleton() {
  return (
    <LoadingRegion>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonBlock key={i} className="h-24" />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }, (_, i) => (
            <SkeletonBlock key={i} className="h-chartHeight" />
          ))}
        </div>
        <SkeletonBlock className="h-mapHeight" />
      </div>
    </LoadingRegion>
  );
}

function Charts({ data }: { data: DashboardData }) {
  const passRates = data.passRates.map((p) => ({ name: t(`enums.examType.${p.type}`), rate: p.rate }));
  return (
    <div className="grid grid-cols-3 gap-4">
      <Card title={t('dashboard.chartRequests')}>
        <figure dir="ltr" aria-label={t('dashboard.chartRequests')} className="h-chartHeight">
          <ResponsiveContainer width="100%" height={chartHeight}>
            <LineChart data={data.requestsByDay} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
              <CartesianGrid stroke={colors.border} vertical={false} />
              <XAxis dataKey="date" reversed tick={axisTick} tickFormatter={(d: string) => formatDate(d).slice(0, 5)} interval={6} />
              <YAxis orientation="right" allowDecimals={false} tick={axisTick} width={28} />
              <Tooltip labelFormatter={(d) => formatDate(String(d))} formatter={(value, name) => [value, t(`enums.requestTypeShort.${name as 'NEW'}`)]} />
              <Legend formatter={(name: string) => t(`enums.requestTypeShort.${name as 'NEW'}`)} />
              {(['NEW', 'RENEWAL', 'CONVERSION'] as const).map((key) => (
                <Line key={key} type="monotone" dataKey={key} stroke={TYPE_COLORS[key]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </figure>
      </Card>
      <Card title={t('dashboard.chartPassRates')}>
        <figure dir="ltr" aria-label={t('dashboard.chartPassRates')} className="h-chartHeight">
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart data={passRates} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
              <CartesianGrid stroke={colors.border} vertical={false} />
              <XAxis dataKey="name" reversed tick={axisTick} />
              <YAxis orientation="right" domain={[0, 100]} tick={axisTick} unit="%" width={44} />
              <Tooltip formatter={(value) => [`${String(value)}%`, t('dashboard.passRate')]} />
              <Bar dataKey="rate" fill={colors.primary} radius={[8, 8, 0, 0]} maxBarSize={64} label={{ position: 'top', fill: colors.text, fontSize: axisTick.fontSize, formatter: (v: number) => `${v}%` }} />
            </BarChart>
          </ResponsiveContainer>
        </figure>
      </Card>
      <Card title={t('dashboard.chartViolations')}>
        <figure dir="ltr" aria-label={t('dashboard.chartViolations')} className="h-chartHeight">
          <ResponsiveContainer width="100%" height={chartHeight}>
            <BarChart data={data.violationsByType} layout="vertical" margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
              <CartesianGrid stroke={colors.border} horizontal={false} />
              <XAxis type="number" reversed allowDecimals={false} tick={axisTick} />
              <YAxis type="category" dataKey="title" orientation="right" width={150} tick={axisTick} />
              <Tooltip formatter={(value) => [value, t('dashboard.count')]} />
              <Bar dataKey="count" fill={colors.police} radius={[8, 0, 0, 8]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </figure>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  const { reports } = useRepositories();
  const navigate = useNavigate();
  const query = useQuery({ queryKey: ['dashboard'], queryFn: () => reports.dashboard() });

  const columns: Column<LicenseRequest>[] = [
    { key: 'requestNo', header: t('common.requestNo'), render: (r) => <span dir="ltr">{r.requestNo}</span> },
    { key: 'name', header: t('common.fullName'), render: (r) => fullName(r.citizen.name) },
    { key: 'type', header: t('common.type'), render: (r) => t(`enums.requestType.${r.type}`) },
    { key: 'category', header: t('common.category'), render: (r) => r.category },
    { key: 'createdAt', header: t('common.createdAt'), render: (r) => formatDate(r.createdAt) },
    { key: 'status', header: t('common.status'), render: (r) => <StatusBadge kind="request" value={r.status} /> },
  ];

  return (
    <div>
      <QueryState query={query} skeleton={<DashboardSkeleton />}>
        {(data) => (
          <div className="flex flex-col gap-6">
            <div className="grid grid-cols-3 gap-4">
              <KpiCard tone="warning" icon={<UserCheck size={24} aria-hidden />} label={t('dashboard.kpiPendingAccounts')} value={data.pendingAccounts} />
              <KpiCard
                tone="warning"
                icon={<ClipboardList size={24} aria-hidden />}
                label={t('dashboard.kpiUnderReview')}
                value={data.underReview.NEW + data.underReview.RENEWAL + data.underReview.CONVERSION}
                hint={t('dashboard.kpiUnderReviewSplit', { new: data.underReview.NEW, renewal: data.underReview.RENEWAL, conversion: data.underReview.CONVERSION })}
              />
              <KpiCard tone="primary" icon={<CalendarCheck size={24} aria-hidden />} label={t('dashboard.kpiExamsToday')} value={data.examsToday} />
              <KpiCard tone="accent" icon={<FileBadge size={24} aria-hidden />} label={t('dashboard.kpiAwaitingIssuance')} value={data.awaitingIssuance} />
              <KpiCard tone="danger" icon={<Receipt size={24} aria-hidden />} label={t('dashboard.kpiUnpaid')} value={formatMoney(data.unpaidViolationsAmount)} />
              <KpiCard tone="danger" icon={<ShieldAlert size={24} aria-hidden />} label={t('dashboard.kpiOpenIncidents')} value={data.openIncidents} />
            </div>
            <Charts data={data} />
            <Card
              padded={false}
              title={t('dashboard.latestRequests')}
              actions={
                <Button variant="text" size="sm" onClick={() => navigate('/licenses')}>
                  {t('dashboard.viewAll')}
                </Button>
              }
            >
              <DataTable
                caption={t('dashboard.latestRequests')}
                columns={columns}
                query={{ data: { items: data.latestRequests, total: data.latestRequests.length, page: 1, pageSize: 10 }, isPending: false, isError: false, error: null, refetch: query.refetch }}
                rowKey={(r) => r.id}
                rowLabel={(r) => r.requestNo}
                onRowClick={(r) => navigate(`/licenses?id=${r.id}`)}
              />
            </Card>
          </div>
        )}
      </QueryState>
    </div>
  );
}
