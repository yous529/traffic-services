import { useId, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { formatDate, fullName, todayIso } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useRepositories } from '../../data';
import { LICENSE_CATEGORIES, REQUEST_STATUSES, REQUEST_TYPES } from '../../domain/enums';
import type { LicenseRequest } from '../../domain/models';
import { Card } from '../../components/ui/layout';
import { DataTable, DateFilter, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { SelectField } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Drawer } from '../../components/ui/overlays';
import { PanelSkeleton, QueryState } from '../../components/ui/states';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';
import { RejectReasonModal } from '../../components/shared';
import { useDrawerParam } from '../../lib/useDrawerParam';
import { useCan } from '../auth/session';
import { SlotPickerModal } from '../exams/SlotPickerModal';
import {
  CitizenSection,
  ConversionComparison,
  CriminalSection,
  DocumentsViewer,
  HistorySection,
} from './RequestSections';
import { useRequestMutation, useSettings } from './hooks';

const REJECT_REASONS = ['criminal', 'expired_docs', 'unclear_docs', 'data_mismatch', 'custom'] as const;

function RequestActions({ request, onDone }: { request: LicenseRequest; onDone: () => void }) {
  const { licenseRequests, documents } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const hintId = useId();
  const [dialog, setDialog] = useState<'slot' | 'confirm' | 'reject' | null>(null);
  const settings = useSettings();

  const needsReview = request.type !== 'CONVERSION';
  const review = request.criminalReview?.result;
  const blocked = needsReview && review !== 'CLEAR';
  const hint = !needsReview ? null : review === 'HAS_RECORD' ? t('licenses.approveBlockedRecord') : !review ? t('licenses.approveDisabledHint') : null;

  const finishWithLicence = useRequestMutation(
    async () => {
      const updated = request.type === 'RENEWAL' ? await licenseRequests.approveRenewal(request.id) : await licenseRequests.activateConversion(request.id);
      return updated.issuedDocumentId ? documents.get(updated.issuedDocumentId) : null;
    },
    (doc) => {
      const licenseNo = doc?.licenseNo ?? '';
      toast.success(request.type === 'RENEWAL' ? t('licenses.approvedRenewal', { licenseNo }) : t('licenses.activated', { licenseNo }));
      setDialog(null);
      onDone();
    },
  );

  const approveLabel =
    request.type === 'NEW' ? t('licenses.approveNew') : request.type === 'RENEWAL' ? t('licenses.approveRenewal') : t('licenses.activateConversion');

  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={blocked}
          aria-describedby={hint ? hintId : undefined}
          title={hint ?? undefined}
          onClick={() => setDialog(request.type === 'NEW' ? 'slot' : 'confirm')}
        >
          {approveLabel}
        </Button>
        <Button variant="danger" onClick={() => setDialog('reject')}>
          {t('licenses.reject')}
        </Button>
      </div>
      {hint && (
        <p id={hintId} className="text-sm text-textMuted">
          {hint}
        </p>
      )}

      <SlotPickerModal
        open={dialog === 'slot'}
        title={t('licenses.chooseSlotTitle')}
        hint={t('licenses.chooseSlotHint')}
        type="EYE"
        from={todayIso()}
        confirmLabel={t('licenses.approveNew')}
        onClose={() => setDialog(null)}
        onPick={async (slot) => {
          try {
            await licenseRequests.approveNewWithEyeExam(request.id, slot.id);
            toast.success(t('licenses.approvedNew', { date: formatDate(slot.date) }));
            setDialog(null);
            onDone();
            void invalidate();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
      <ConfirmDialog
        open={dialog === 'confirm'}
        title={request.type === 'RENEWAL' ? t('licenses.renewalConfirmTitle') : t('licenses.conversionConfirmTitle')}
        body={
          request.type === 'RENEWAL'
            ? t('licenses.renewalConfirmBody', { years: settings.data?.licenseValidityYears ?? 10 })
            : t('licenses.conversionConfirmBody')
        }
        confirmLabel={approveLabel}
        loading={finishWithLicence.busy}
        onConfirm={finishWithLicence.run}
        onClose={() => setDialog(null)}
      />
      <RejectReasonModal
        open={dialog === 'reject'}
        title={t('licenses.rejectTitle')}
        reasons={REJECT_REASONS.filter((r) => r !== 'criminal' || needsReview).map((r) => ({ value: r, label: t(`licenses.reasons.${r}`) }))}
        onClose={() => setDialog(null)}
        onSubmit={async (reason) => {
          try {
            await licenseRequests.reject(request.id, reason);
            toast.success(t('licenses.rejectedToast'));
            setDialog(null);
            onDone();
            void invalidate();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </div>
  );
}

function LicenseDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { licenseRequests } = useRepositories();
  const canCriminal = useCan('view_criminal_check');
  const detail = useQuery({ queryKey: ['licenseRequest', id], queryFn: () => licenseRequests.get(id) });
  const settings = useSettings();
  const request = detail.data;

  return (
    <Drawer
      open
      wide
      onClose={onClose}
      title={request ? t('licenses.drawerTitle', { requestNo: request.requestNo }) : t('licenses.title')}
      subtitle={
        request && (
          <>
            <span>{t(`enums.requestType.${request.type}`)}</span>
            <StatusBadge kind="request" value={request.status} />
          </>
        )
      }
      footer={request?.status === 'UNDER_REVIEW' && <RequestActions request={request} onDone={onClose} />}
    >
      <QueryState
        query={{
          data: request && settings.data ? { request, settings: settings.data } : undefined,
          isPending: detail.isPending || settings.isPending,
          isError: detail.isError || settings.isError,
          error: detail.error ?? settings.error,
          refetch: () => Promise.all([detail.refetch(), settings.refetch()]),
        }}
        skeleton={<PanelSkeleton lines={12} />}
      >
        {({ request: r, settings: s }) => (
          <div className="flex flex-col gap-4">
            <CitizenSection request={r} />
            {r.type === 'CONVERSION' ? (
              <ConversionComparison request={r} />
            ) : (
              <>
                <DocumentsViewer documents={r.documents} settings={s} />
                {canCriminal && <CriminalSection key={r.criminalReview?.reviewedAt ?? 'none'} request={r} settings={s} />}
              </>
            )}
            <HistorySection request={r} />
          </div>
        )}
      </QueryState>
    </Drawer>
  );
}

export default function LicensesPage() {
  const { licenseRequests } = useRepositories();
  const list = useListState();
  const drawer = useDrawerParam();
  const query = useQuery({ queryKey: ['licenseRequests', list.params], queryFn: () => licenseRequests.list(list.params), placeholderData: keepPreviousData });

  const columns: Column<LicenseRequest>[] = [
    { key: 'requestNo', header: t('common.requestNo'), sortable: true, render: (r) => <span dir="ltr">{r.requestNo}</span> },
    { key: 'name', header: t('common.fullName'), sortable: true, render: (r) => fullName(r.citizen.name) },
    { key: 'nationalId', header: t('common.nationalId'), render: (r) => <span dir="ltr">{r.citizen.nationalId}</span> },
    { key: 'type', header: t('common.type'), sortable: true, render: (r) => t(`enums.requestTypeShort.${r.type}`) },
    { key: 'category', header: t('common.category'), sortable: true, render: (r) => r.category },
    { key: 'createdAt', header: t('common.createdAt'), sortable: true, render: (r) => formatDate(r.createdAt) },
    { key: 'status', header: t('common.status'), sortable: true, render: (r) => <StatusBadge kind="request" value={r.status} /> },
  ];

  return (
    <div>
      <Card padded={false}>
        <TableToolbar list={list} searchPlaceholder={t('licenses.searchPlaceholder')}>
          <div className="w-sidebarWidth">
            <SelectField label={t('licenses.filterType')} value={list.filters.type ?? ''} onChange={(v) => list.setFilter('type', v)} placeholder={t('common.all')} options={REQUEST_TYPES.map((v) => ({ value: v, label: t(`enums.requestTypeShort.${v}`) }))} />
          </div>
          <div className="w-thumb">
            <SelectField label={t('licenses.filterCategory')} value={list.filters.category ?? ''} onChange={(v) => list.setFilter('category', v)} placeholder={t('common.all')} options={LICENSE_CATEGORIES.map((v) => ({ value: v, label: v }))} />
          </div>
          <div className="w-sidebarWidth">
            <SelectField label={t('licenses.filterStatus')} value={list.filters.status ?? ''} onChange={(v) => list.setFilter('status', v)} placeholder={t('common.all')} options={REQUEST_STATUSES.map((v) => ({ value: v, label: t(`enums.requestStatus.${v}`) }))} />
          </div>
          <div className="w-sidebarWidth">
            <DateFilter label={t('common.fromDate')} value={list.filters.from ?? ''} onChange={(v) => list.setFilter('from', v)} />
          </div>
          <div className="w-sidebarWidth">
            <DateFilter label={t('common.toDate')} value={list.filters.to ?? ''} onChange={(v) => list.setFilter('to', v)} />
          </div>
        </TableToolbar>
        <DataTable caption={t('licenses.title')} columns={columns} query={query} list={list} rowKey={(r) => r.id} rowLabel={(r) => r.requestNo} onRowClick={(r) => drawer.open(r.id)} />
      </Card>
      {drawer.id && <LicenseDrawer key={drawer.id} id={drawer.id} onClose={drawer.close} />}
    </div>
  );
}
