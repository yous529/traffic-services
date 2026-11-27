import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { t } from '../../i18n';
import { formatDate, formatDateTime, fullName } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useRepositories } from '../../data';
import { ACCOUNT_STATUSES, CITIES } from '../../domain/enums';
import type { AccountRequest } from '../../domain/models';
import { Card, Alert, DefinitionList, Tabs } from '../../components/ui/layout';
import { CorrectionsTab } from './CorrectionsTab';
import { DataTable, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { SelectField } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Drawer } from '../../components/ui/overlays';
import { PanelSkeleton, QueryState } from '../../components/ui/states';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';
import { RejectReasonModal } from '../../components/shared';
import { useDrawerParam } from '../../lib/useDrawerParam';

const REJECT_REASONS = ['data_mismatch', 'duplicate', 'invalid_phone', 'custom'] as const;

function AccountDrawer({ id, onClose }: { id: string; onClose: () => void }) {
  const { users } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const detail = useQuery({ queryKey: ['account', id], queryFn: () => users.getAccountRequest(id) });

  const approve = useMutation({
    mutationFn: () => users.approveAccount(id),
    onSuccess: () => {
      toast.success(t('accounts.approved'));
      setConfirmApprove(false);
      onClose();
      void invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const name = detail.data ? fullName(detail.data.name) : '';

  return (
    <Drawer
      open
      onClose={onClose}
      title={detail.data ? t('accounts.drawerTitle', { requestNo: detail.data.requestNo }) : t('accounts.title')}
      subtitle={detail.data && <StatusBadge kind="account" value={detail.data.status} />}
      footer={
        detail.data?.status === 'PENDING' && (
          <>
            <Button onClick={() => setConfirmApprove(true)}>{t('accounts.approve')}</Button>
            <Button variant="danger" onClick={() => setRejecting(true)}>
              {t('accounts.reject')}
            </Button>
          </>
        )
      }
    >
      <QueryState query={detail} skeleton={<PanelSkeleton />}>
        {(account) => (
          <div className="flex flex-col gap-4">
            {account.duplicateNationalId && (
              <Alert tone="warning" icon={<AlertTriangle size={18} aria-hidden />}>
                {t('accounts.duplicateNationalId')}
              </Alert>
            )}
            {account.duplicatePhone && (
              <Alert tone="warning" icon={<AlertTriangle size={18} aria-hidden />}>
                {t('accounts.duplicatePhone')}
              </Alert>
            )}
            <Card>
              <DefinitionList
                items={[
                  { label: t('common.fullName'), value: fullName(account.name) },
                  { label: t('common.nationalId'), value: <span dir="ltr">{account.nationalId}</span> },
                  { label: t('common.gender'), value: t(`enums.gender.${account.gender}`) },
                  { label: t('common.birthDate'), value: formatDate(account.birthDate) },
                  { label: t('common.phone'), value: <span dir="ltr">{account.phone}</span> },
                  { label: t('common.city'), value: account.city },
                  { label: t('common.requestNo'), value: <span dir="ltr">{account.requestNo}</span> },
                  { label: t('common.createdAt'), value: formatDateTime(account.createdAt) },
                ]}
              />
            </Card>
            {account.rejectionReason && (
              <Alert tone="danger">
                {t('accounts.rejectionReason')}: {account.rejectionReason}
              </Alert>
            )}
            {account.suspensionReason && (
              <Alert tone="danger">
                {t('accounts.suspensionReason')}: {account.suspensionReason}
              </Alert>
            )}
          </div>
        )}
      </QueryState>
      <ConfirmDialog
        open={confirmApprove}
        title={t('accounts.approveConfirmTitle')}
        body={t('accounts.approveConfirmBody', { name })}
        confirmLabel={t('accounts.approve')}
        loading={approve.isPending}
        onConfirm={() => approve.mutate()}
        onClose={() => setConfirmApprove(false)}
      />
      <RejectReasonModal
        open={rejecting}
        title={t('accounts.rejectTitle')}
        reasons={REJECT_REASONS.map((r) => ({ value: r, label: t(`accounts.reasons.${r}`) }))}
        onClose={() => setRejecting(false)}
        onSubmit={async (reason) => {
          try {
            await users.rejectAccount(id, reason);
            toast.success(t('accounts.rejected'));
            setRejecting(false);
            onClose();
            void invalidate();
          } catch (e) {
            toast.error(errorMessage(e));
          }
        }}
      />
    </Drawer>
  );
}

export default function AccountsPage() {
  const { users } = useRepositories();
  const list = useListState({ status: 'PENDING' });
  const drawer = useDrawerParam();
  // Notifications link to ?tab=corrections.
  const [tab, setTab] = useState<'accounts' | 'corrections'>(() =>
    new URLSearchParams(window.location.search).get('tab') === 'corrections' ? 'corrections' : 'accounts',
  );
  const query = useQuery({ queryKey: ['accounts', list.params], queryFn: () => users.listAccountRequests(list.params), placeholderData: keepPreviousData });

  const columns: Column<AccountRequest>[] = [
    { key: 'name', header: t('common.fullName'), sortable: true, render: (a) => fullName(a.name) },
    { key: 'nationalId', header: t('common.nationalId'), render: (a) => <span dir="ltr">{a.nationalId}</span> },
    { key: 'gender', header: t('common.gender'), render: (a) => t(`enums.gender.${a.gender}`) },
    { key: 'phone', header: t('common.phone'), render: (a) => <span dir="ltr">{a.phone}</span> },
    { key: 'city', header: t('common.city'), sortable: true, render: (a) => a.city },
    { key: 'createdAt', header: t('common.createdAt'), sortable: true, render: (a) => formatDate(a.createdAt) },
    { key: 'status', header: t('common.status'), sortable: true, render: (a) => <StatusBadge kind="account" value={a.status} /> },
  ];

  return (
    <div>
      <Tabs
        label={t('accounts.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'accounts', label: t('accounts.title') },
          { value: 'corrections', label: t('accounts.correctionsTab') },
        ]}
      />
      {tab === 'corrections' ? (
        <CorrectionsTab />
      ) : (
      <Card padded={false}>
        <TableToolbar list={list} searchPlaceholder={t('accounts.searchPlaceholder')}>
          <div className="w-sidebarWidth">
            <SelectField
              label={t('common.status')}
              value={list.filters.status ?? ''}
              onChange={(v) => list.setFilter('status', v)}
              placeholder={t('common.all')}
              options={ACCOUNT_STATUSES.map((s) => ({ value: s, label: t(`enums.accountStatus.${s}`) }))}
            />
          </div>
          <div className="w-sidebarWidth">
            <SelectField
              label={t('common.city')}
              value={list.filters.city ?? ''}
              onChange={(v) => list.setFilter('city', v)}
              placeholder={t('common.all')}
              options={CITIES.map((c) => ({ value: c, label: c }))}
            />
          </div>
        </TableToolbar>
        <DataTable caption={t('accounts.title')} columns={columns} query={query} list={list} rowKey={(a) => a.id} rowLabel={(a) => fullName(a.name)} onRowClick={(a) => drawer.open(a.id)} />
      </Card>
      )}
      {drawer.id && <AccountDrawer key={drawer.id} id={drawer.id} onClose={drawer.close} />}
    </div>
  );
}
