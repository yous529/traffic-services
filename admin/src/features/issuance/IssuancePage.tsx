import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { t } from '../../i18n';
import { colors } from '../../design/tokens';
import { daysBetween, formatDate, fullName, todayIso } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { useRepositories } from '../../data';
import { DOCUMENT_STATUSES, LICENSE_CATEGORIES, REQUEST_TYPES } from '../../domain/enums';
import type { AwaitingIssuanceItem, LicenseDocument } from '../../domain/models';
import { Alert, Card, DefinitionList, Tabs } from '../../components/ui/layout';
import { DataTable, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { SelectField, TextArea } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Drawer, Modal } from '../../components/ui/overlays';
import { PanelSkeleton, QueryState, SkeletonBlock } from '../../components/ui/states';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';
import { useDrawerParam } from '../../lib/useDrawerParam';
import { Can } from '../auth/guards';

function QrImage({ payload, label }: { payload: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload, { margin: 1, width: 320, color: { dark: colors.text, light: colors.surface } })
      .then((url) => active && setSrc(url))
      .catch(() => active && setSrc(null));
    return () => {
      active = false;
    };
  }, [payload]);
  return src ? <img src={src} alt={label} className="h-qrSize w-qrSize" /> : <SkeletonBlock className="h-qrSize w-qrSize" />;
}

/** Digital licence preview (same layout the citizen app shows). */
export function LicenseCard({ doc }: { doc: LicenseDocument }) {
  return (
    <div className="overflow-hidden rounded-card border border-border bg-surface">
      <div className="flex items-center justify-between bg-primary px-6 py-3 text-surface">
        <span className="text-lg font-bold">{t('issuance.cardTitle')}</span>
        <span className="text-sm">{t('app.state')}</span>
      </div>
      <div className="flex gap-6 p-6">
        <img src={doc.citizen.photoUrl} alt={fullName(doc.citizen.name)} className="h-thumb w-thumb rounded-field border border-border object-cover" />
        <div className="flex-1">
          <DefinitionList
            items={[
              { label: t('license.holder'), value: fullName(doc.citizen.name) },
              { label: t('common.nationalId'), value: <span dir="ltr">{doc.citizen.nationalId}</span> },
              { label: t('license.categoryLabel'), value: t(`enums.category.${doc.category}`) },
              { label: t('issuance.licenseNo'), value: <span dir="ltr">{doc.licenseNo}</span> },
              { label: t('issuance.issueDate'), value: formatDate(doc.issueDate) },
              { label: t('issuance.expiryDate'), value: formatDate(doc.expiryDate) },
            ]}
          />
          <div className="mt-4">
            <StatusBadge kind="document" value={doc.status} />
          </div>
        </div>
        <QrImage payload={doc.qrPayload} label={t('issuance.qrLabel', { licenseNo: doc.licenseNo })} />
      </div>
    </div>
  );
}

function SuspendFlow({ doc, onDone }: { doc: LicenseDocument; onDone: () => void }) {
  const { documents } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [step, setStep] = useState<'reason' | 'confirm' | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm({ reason: '' }, { reason: (v) => (v.trim().length >= 5 ? null : t('validation.reasonRequired')) });
  const toConfirm = form.handleSubmit(() => setStep('confirm'));

  const confirm = async () => {
    setBusy(true);
    try {
      await documents.suspend(doc.id, form.values.reason);
      toast.success(t('issuance.suspended'));
      setStep(null);
      onDone();
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button variant="danger" onClick={() => setStep('reason')}>
        {t('issuance.suspend')}
      </Button>
      <Modal
        open={step === 'reason'}
        title={t('issuance.suspendTitle', { licenseNo: doc.licenseNo })}
        onClose={() => setStep(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setStep(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void toConfirm()}>
              {t('common.next')}
            </Button>
          </>
        }
      >
        <form onSubmit={toConfirm} noValidate>
          <TextArea label={t('issuance.suspendReason')} value={form.values.reason} onChange={(v) => form.setValue('reason', v)} onBlur={() => form.blur('reason')} error={form.errors.reason} required />
        </form>
      </Modal>
      <ConfirmDialog
        open={step === 'confirm'}
        title={t('issuance.suspendConfirmTitle')}
        body={t('issuance.suspendConfirmBody')}
        confirmLabel={t('issuance.suspend')}
        variant="danger"
        loading={busy}
        onConfirm={() => void confirm()}
        onClose={() => setStep('reason')}
      />
    </>
  );
}

function DocumentDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { documents } = useRepositories();
  const detail = useQuery({ queryKey: ['document', id], queryFn: () => documents.get(id) });
  const doc = detail.data;
  return (
    <Drawer
      open
      wide
      onClose={onClose}
      title={doc ? t('issuance.drawerTitle', { licenseNo: doc.licenseNo }) : t('issuance.title')}
      subtitle={doc && <StatusBadge kind="document" value={doc.status} />}
      footer={
        doc?.status === 'ACTIVE' && (
          <Can permission="suspend_documents">
            <SuspendFlow doc={doc} onDone={onClose} />
          </Can>
        )
      }
    >
      <QueryState query={detail} skeleton={<PanelSkeleton lines={8} />}>
        {(d) => (
          <div className="flex flex-col gap-4">
            <Card title={t('issuance.preview')}>
              <LicenseCard doc={d} />
            </Card>
            <Card>
              <DefinitionList
                items={[
                  { label: t('issuance.source'), value: t(`enums.requestType.${d.source}`) },
                  { label: t('common.requestNo'), value: <span dir="ltr">{d.requestNo}</span> },
                  { label: t('common.phone'), value: <span dir="ltr">{d.citizen.phone}</span> },
                  { label: t('common.city'), value: d.citizen.city },
                ]}
              />
            </Card>
            {d.suspensionReason && <Alert tone="danger">{`${t('issuance.suspensionReason')}: ${d.suspensionReason}`}</Alert>}
          </div>
        )}
      </QueryState>
    </Drawer>
  );
}

function AwaitingTab() {
  const { documents } = useRepositories();
  const navigate = useNavigate();
  const list = useListState();
  const query = useQuery({ queryKey: ['awaitingIssuance', list.params], queryFn: () => documents.listAwaitingIssuance(list.params), placeholderData: keepPreviousData });
  const today = todayIso();
  const columns: Column<AwaitingIssuanceItem>[] = [
    { key: 'requestNo', header: t('common.requestNo'), sortable: true, render: (r) => <span dir="ltr">{r.requestNo}</span> },
    { key: 'name', header: t('common.fullName'), sortable: true, render: (r) => fullName(r.citizenName) },
    { key: 'nationalId', header: t('common.nationalId'), render: (r) => <span dir="ltr">{r.nationalId}</span> },
    { key: 'category', header: t('common.category'), render: (r) => r.category },
    { key: 'passed', header: t('issuance.drivingPassedAt'), render: (r) => formatDate(r.drivingPassedAt) },
    { key: 'scheduledIssueDate', header: t('issuance.scheduledDate'), sortable: true, render: (r) => formatDate(r.scheduledIssueDate) },
    {
      key: 'days',
      header: t('issuance.daysLeft'),
      render: (r) => {
        const days = Math.max(0, daysBetween(today, r.scheduledIssueDate));
        return <span className="font-semibold">{days === 0 ? t('issuance.issuesToday') : t('common.days', { count: days })}</span>;
      },
    },
  ];
  return (
    <Card padded={false}>
      <TableToolbar list={list} searchPlaceholder={t('licenses.searchPlaceholder')}>
        <div className="w-thumb">
          <SelectField label={t('common.category')} value={list.filters.category ?? ''} onChange={(v) => list.setFilter('category', v)} placeholder={t('common.all')} options={LICENSE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
        </div>
      </TableToolbar>
      <DataTable caption={t('issuance.tabAwaiting')} columns={columns} query={query} list={list} rowKey={(r) => r.requestId} rowLabel={(r) => r.requestNo} onRowClick={(r) => navigate(`/licenses?id=${r.requestId}`)} />
    </Card>
  );
}

function IssuedTab() {
  const { documents } = useRepositories();
  const list = useListState();
  const drawer = useDrawerParam();
  const query = useQuery({ queryKey: ['issued', list.params], queryFn: () => documents.listIssued(list.params), placeholderData: keepPreviousData });
  const columns: Column<LicenseDocument>[] = [
    { key: 'licenseNo', header: t('issuance.licenseNo'), sortable: true, render: (d) => <span dir="ltr">{d.licenseNo}</span> },
    { key: 'name', header: t('common.fullName'), sortable: true, render: (d) => fullName(d.citizen.name) },
    { key: 'nationalId', header: t('common.nationalId'), render: (d) => <span dir="ltr">{d.citizen.nationalId}</span> },
    { key: 'category', header: t('common.category'), render: (d) => d.category },
    { key: 'source', header: t('issuance.source'), render: (d) => t(`enums.requestTypeShort.${d.source}`) },
    { key: 'issueDate', header: t('issuance.issueDate'), sortable: true, render: (d) => formatDate(d.issueDate) },
    { key: 'expiryDate', header: t('issuance.expiryDate'), sortable: true, render: (d) => formatDate(d.expiryDate) },
    { key: 'status', header: t('common.status'), render: (d) => <StatusBadge kind="document" value={d.status} /> },
  ];
  return (
    <Card padded={false}>
      <TableToolbar list={list} searchPlaceholder={t('issuance.searchPlaceholder')}>
        <div className="w-sidebarWidth">
          <SelectField label={t('common.status')} value={list.filters.status ?? ''} onChange={(v) => list.setFilter('status', v)} placeholder={t('common.all')} options={DOCUMENT_STATUSES.map((s) => ({ value: s, label: t(`enums.documentStatus.${s}`) }))} />
        </div>
        <div className="w-sidebarWidth">
          <SelectField label={t('issuance.source')} value={list.filters.source ?? ''} onChange={(v) => list.setFilter('source', v)} placeholder={t('common.all')} options={REQUEST_TYPES.map((s) => ({ value: s, label: t(`enums.requestTypeShort.${s}`) }))} />
        </div>
      </TableToolbar>
      <DataTable caption={t('issuance.tabIssued')} columns={columns} query={query} list={list} rowKey={(d) => d.id} rowLabel={(d) => d.licenseNo} onRowClick={(d) => drawer.open(d.id)} />
      {drawer.id && <DocumentDrawer key={drawer.id} id={drawer.id} onClose={drawer.close} />}
    </Card>
  );
}

export default function IssuancePage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'issued' ? 'issued' : 'awaiting';
  return (
    <div>
      <Tabs
        label={t('issuance.title')}
        value={tab}
        onChange={(v) => setParams(v === 'issued' ? { tab: 'issued' } : {})}
        tabs={[
          { value: 'awaiting', label: t('issuance.tabAwaiting') },
          { value: 'issued', label: t('issuance.tabIssued') },
        ]}
      />
      {tab === 'awaiting' ? <AwaitingTab /> : <IssuedTab />}
    </div>
  );
}
