import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Banknote, CircleDollarSign, Receipt } from 'lucide-react';
import { t } from '../../i18n';
import { formatDateTime, formatMoney, fullName } from '../../lib/format';
import { useRepositories } from '../../data';
import { VIOLATION_STATUSES } from '../../domain/enums';
import type { Payment, Violation } from '../../domain/models';
import { Card, KpiCard, Tabs } from '../../components/ui/layout';
import { DataTable, DateFilter, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { SelectField } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { LoadingRegion, QueryState, SkeletonBlock } from '../../components/ui/states';
import { useCan } from '../auth/session';
import { OverdueTab } from './OverdueTab';

function ViolationsTab() {
  const { violations } = useRepositories();
  const list = useListState();
  const query = useQuery({ queryKey: ['violations', list.params], queryFn: () => violations.listViolations(list.params), placeholderData: keepPreviousData });
  const columns: Column<Violation>[] = [
    { key: 'violationNo', header: t('violations.violationNo'), sortable: true, render: (v) => <span dir="ltr">{v.violationNo}</span> },
    { key: 'name', header: t('common.fullName'), render: (v) => fullName(v.citizenName) },
    { key: 'nationalId', header: t('common.nationalId'), render: (v) => <span dir="ltr">{v.nationalId}</span> },
    { key: 'article', header: t('violations.violationType'), sortable: true, render: (v) => `${t('violations.articleLabel', { number: v.articleNumber })} — ${v.articleTitle}` },
    { key: 'at', header: t('common.date'), sortable: true, render: (v) => formatDateTime(v.at) },
    { key: 'location', header: t('violations.location'), render: (v) => v.location },
    { key: 'amount', header: t('common.amount'), sortable: true, render: (v) => formatMoney(v.amount) },
    { key: 'status', header: t('common.status'), render: (v) => <StatusBadge kind="violation" value={v.status} /> },
  ];
  return (
    <Card padded={false}>
      <TableToolbar list={list} searchPlaceholder={t('violations.searchViolations')}>
        <div className="w-sidebarWidth">
          <SelectField label={t('common.status')} value={list.filters.status ?? ''} onChange={(v) => list.setFilter('status', v)} placeholder={t('common.all')} options={VIOLATION_STATUSES.map((s) => ({ value: s, label: t(`enums.violationStatus.${s}`) }))} />
        </div>
        <div className="w-sidebarWidth">
          <DateFilter label={t('common.fromDate')} value={list.filters.from ?? ''} onChange={(v) => list.setFilter('from', v)} />
        </div>
        <div className="w-sidebarWidth">
          <DateFilter label={t('common.toDate')} value={list.filters.to ?? ''} onChange={(v) => list.setFilter('to', v)} />
        </div>
      </TableToolbar>
      <DataTable caption={t('violations.tabViolations')} columns={columns} query={query} list={list} rowKey={(v) => v.id} />
    </Card>
  );
}

function PaymentsTab() {
  const { violations } = useRepositories();
  const list = useListState();
  const query = useQuery({ queryKey: ['payments', list.params], queryFn: () => violations.listPayments(list.params), placeholderData: keepPreviousData });
  const columns: Column<Payment>[] = [
    { key: 'receiptNo', header: t('violations.receiptNo'), sortable: true, render: (p) => <span dir="ltr">{p.receiptNo}</span> },
    { key: 'violationNo', header: t('violations.violationNo'), render: (p) => <span dir="ltr">{p.violationNo}</span> },
    { key: 'name', header: t('common.fullName'), render: (p) => fullName(p.citizenName) },
    { key: 'paidAt', header: t('violations.paidAt'), sortable: true, render: (p) => formatDateTime(p.paidAt) },
    { key: 'amount', header: t('common.amount'), sortable: true, render: (p) => formatMoney(p.amount) },
  ];
  return (
    <Card padded={false}>
      <TableToolbar list={list} searchPlaceholder={t('violations.searchPayments')}>
        <div className="w-sidebarWidth">
          <DateFilter label={t('common.fromDate')} value={list.filters.from ?? ''} onChange={(v) => list.setFilter('from', v)} />
        </div>
        <div className="w-sidebarWidth">
          <DateFilter label={t('common.toDate')} value={list.filters.to ?? ''} onChange={(v) => list.setFilter('to', v)} />
        </div>
      </TableToolbar>
      <DataTable caption={t('violations.tabPayments')} columns={columns} query={query} list={list} rowKey={(p) => p.id} />
    </Card>
  );
}

export default function ViolationsPage() {
  const { violations } = useRepositories();
  const canCollect = useCan('manage_collections');
  const [tab, setTab] = useState<'violations' | 'payments' | 'overdue'>('violations');
  const summary = useQuery({ queryKey: ['violationSummary'], queryFn: () => violations.summary() });
  return (
    <div className="flex flex-col gap-6">
      <QueryState
        query={summary}
        skeleton={
          <LoadingRegion>
            <div className="grid grid-cols-3 gap-4">
              {Array.from({ length: 3 }, (_, i) => (
                <SkeletonBlock key={i} className="h-24" />
              ))}
            </div>
          </LoadingRegion>
        }
      >
        {(s) => (
          <div className="grid grid-cols-3 gap-4">
            <KpiCard icon={<Receipt size={24} aria-hidden />} label={t('violations.kpiCount')} value={s.totalCount} />
            <KpiCard tone="danger" icon={<CircleDollarSign size={24} aria-hidden />} label={t('violations.kpiDue')} value={formatMoney(s.dueAmount)} />
            <KpiCard tone="success" icon={<Banknote size={24} aria-hidden />} label={t('violations.kpiCollected')} value={formatMoney(s.collectedAmount)} />
          </div>
        )}
      </QueryState>
      <div>
        <Tabs
          label={t('violations.title')}
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'violations', label: t('violations.tabViolations') },
            { value: 'payments', label: t('violations.tabPayments') },
            ...(canCollect ? [{ value: 'overdue' as const, label: t('violations.overdueTab') }] : []),
          ]}
        />
        {tab === 'violations' ? <ViolationsTab /> : tab === 'payments' ? <PaymentsTab /> : <OverdueTab />}
      </div>
    </div>
  );
}
