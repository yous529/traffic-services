import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { t } from '../../i18n';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { all, libyanPhone, required } from '../../lib/validation';
import { apiErrorCode } from '../../data/errors';
import { useRepositories } from '../../data';
import { PERMISSIONS, ROLE_IDS, STAFF_KINDS, type Permission, type RoleId, type StaffKind } from '../../domain/enums';
import type { StaffUser, Unit } from '../../domain/models';
import { Card, Tabs } from '../../components/ui/layout';
import { DataTable, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { NumberField, SelectField, TextField, Toggle } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/overlays';
import { PanelSkeleton, QueryState } from '../../components/ui/states';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';
import { useCan } from '../auth/session';

function UserModal({ user, units, onClose }: { user: StaffUser | null; units: Unit[]; onClose: () => void }) {
  const { users } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(null);
  const form = useForm(
    {
      fullName: user?.fullName ?? '',
      username: user?.username ?? '',
      employeeNo: user?.employeeNo ?? '',
      kind: (user?.kind ?? '') as StaffKind | '',
      role: (user?.role ?? '') as RoleId | '',
      unitId: user?.unitId ?? '',
      phone: user?.phone ?? '',
    },
    {
      fullName: all(required, (v) => (v.trim().split(/\s+/).length < 3 ? t('validation.required') : null)),
      username: all(required, (v) => (/^[a-z0-9._]{3,}$/i.test(v) ? null : t('validation.required'))),
      employeeNo: (v) => (/^\d{4,8}$/.test(v) ? null : t('validation.number')),
      kind: (v) => (v ? null : t('validation.required')),
      role: (v) => (v ? null : t('validation.required')),
      unitId: (v, values) => (values.kind === 'OFFICER' && !v ? t('validation.required') : null),
      phone: libyanPhone,
    },
  );
  const submit = form.handleSubmit(async (v) => {
    if (!v.kind || !v.role) return;
    const input = { fullName: v.fullName.trim(), username: v.username.trim(), employeeNo: v.employeeNo, kind: v.kind, role: v.role, phone: v.phone, ...(v.unitId ? { unitId: v.unitId } : {}) };
    try {
      if (user) {
        await users.updateStaff(user.id, input);
      } else {
        const created = await users.createStaff(input);
        // Shown once: the API never returns it again.
        if (created.temporaryPassword) setTemporaryPassword(created.temporaryPassword);
      }
      toast.success(t('users.saved'));
      void invalidate();
      if (user) onClose();
    } catch (e) {
      if (apiErrorCode(e) === 'CONFLICT') form.setFieldError('employeeNo', t('users.duplicateEmployeeNo'));
      else toast.error(errorMessage(e));
    }
  });
  if (temporaryPassword) {
    return (
      <Modal open title={t('users.temporaryPasswordTitle')} onClose={onClose} footer={<Button onClick={onClose}>{t('common.close')}</Button>}>
        <p className="text-base text-text">{t('users.temporaryPasswordBody')}</p>
        <p dir="ltr" className="mt-3 select-all rounded-field border border-border bg-bg px-3 py-2 text-center text-xl font-semibold text-text">
          {temporaryPassword}
        </p>
      </Modal>
    );
  }
  return (
    <Modal
      open
      wide
      title={user ? t('users.editTitle', { name: user.fullName }) : t('users.addTitle')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            {t('common.cancel')}
          </Button>
          <Button loading={form.submitting} onClick={() => void submit()}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <form className="grid grid-cols-2 gap-4" onSubmit={submit} noValidate>
        <TextField label={t('users.fullName')} value={form.values.fullName} onChange={(v) => form.setValue('fullName', v)} onBlur={() => form.blur('fullName')} error={form.errors.fullName} required />
        <NumberField label={t('users.employeeNo')} value={form.values.employeeNo} onChange={(v) => form.setValue('employeeNo', v)} onBlur={() => form.blur('employeeNo')} error={form.errors.employeeNo} required />
        <TextField label={t('users.username')} value={form.values.username} onChange={(v) => form.setValue('username', v)} onBlur={() => form.blur('username')} error={form.errors.username} ltr required />
        <TextField label={t('common.phone')} value={form.values.phone} onChange={(v) => form.setValue('phone', v)} onBlur={() => form.blur('phone')} error={form.errors.phone} inputMode="numeric" ltr required />
        <SelectField label={t('users.kind')} value={form.values.kind} onChange={(v) => form.setValue('kind', v as StaffKind)} onBlur={() => form.blur('kind')} error={form.errors.kind} placeholder={t('common.select')} options={STAFF_KINDS.map((k) => ({ value: k, label: t(`enums.staffKind.${k}`) }))} required />
        <SelectField label={t('users.role')} value={form.values.role} onChange={(v) => form.setValue('role', v as RoleId)} onBlur={() => form.blur('role')} error={form.errors.role} placeholder={t('common.select')} options={ROLE_IDS.map((r) => ({ value: r, label: t(`roles.${r}`) }))} required />
        <SelectField
          label={t('users.unit')}
          value={form.values.unitId}
          onChange={(v) => form.setValue('unitId', v)}
          onBlur={() => form.blur('unitId')}
          error={form.errors.unitId}
          placeholder={t('users.noUnit')}
          options={units.map((u) => ({ value: u.id, label: u.name }))}
          required={form.values.kind === 'OFFICER'}
        />
      </form>
    </Modal>
  );
}

function UsersTab() {
  const { users } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const list = useListState();
  const [editing, setEditing] = useState<StaffUser | 'new' | null>(null);
  const [suspending, setSuspending] = useState<StaffUser | null>(null);
  const query = useQuery({ queryKey: ['staff', list.params], queryFn: () => users.listStaff(list.params), placeholderData: keepPreviousData });
  const units = useQuery({ queryKey: ['units'], queryFn: () => users.listUnits() });
  const unitName = (id?: string) => units.data?.find((u) => u.id === id)?.name ?? t('users.noUnit');

  const setStatus = useMutation({
    mutationFn: ({ user, status }: { user: StaffUser; status: StaffUser['status'] }) => users.setStaffStatus(user.id, status),
    onSuccess: () => {
      toast.success(t('users.statusChanged'));
      setSuspending(null);
      void invalidate();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const columns: Column<StaffUser>[] = [
    { key: 'employeeNo', header: t('users.employeeNo'), sortable: true, render: (u) => <span dir="ltr">{u.employeeNo}</span> },
    { key: 'fullName', header: t('users.fullName'), sortable: true, render: (u) => u.fullName },
    { key: 'kind', header: t('users.kind'), render: (u) => t(`enums.staffKind.${u.kind}`) },
    { key: 'role', header: t('users.role'), sortable: true, render: (u) => t(`roles.${u.role}`) },
    { key: 'unit', header: t('users.unit'), render: (u) => unitName(u.unitId) },
    { key: 'status', header: t('common.status'), render: (u) => <StatusBadge kind="staff" value={u.status} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      render: (u) => (
        <div className="flex gap-2">
          <Button variant="text" size="sm" icon={<Pencil size={16} aria-hidden />} onClick={() => setEditing(u)}>
            {t('common.edit')}
          </Button>
          {u.status === 'ACTIVE' ? (
            <Button variant="text" size="sm" onClick={() => setSuspending(u)}>
              {t('users.suspend')}
            </Button>
          ) : (
            <Button variant="text" size="sm" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ user: u, status: 'ACTIVE' })}>
              {t('users.activate')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <Card
      padded={false}
      title={t('users.tabUsers')}
      actions={
        <Button icon={<Plus size={18} aria-hidden />} onClick={() => setEditing('new')}>
          {t('users.add')}
        </Button>
      }
    >
      <TableToolbar list={list} searchPlaceholder={t('users.searchPlaceholder')}>
        <div className="w-sidebarWidth">
          <SelectField label={t('users.kind')} value={list.filters.kind ?? ''} onChange={(v) => list.setFilter('kind', v)} placeholder={t('common.all')} options={STAFF_KINDS.map((k) => ({ value: k, label: t(`enums.staffKind.${k}`) }))} />
        </div>
        <div className="w-sidebarWidth">
          <SelectField label={t('users.role')} value={list.filters.role ?? ''} onChange={(v) => list.setFilter('role', v)} placeholder={t('common.all')} options={ROLE_IDS.map((r) => ({ value: r, label: t(`roles.${r}`) }))} />
        </div>
      </TableToolbar>
      <DataTable caption={t('users.tabUsers')} columns={columns} query={query} list={list} rowKey={(u) => u.id} />
      {editing && <UserModal user={editing === 'new' ? null : editing} units={units.data ?? []} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={suspending !== null}
        title={t('users.suspendConfirmTitle')}
        body={t('users.suspendConfirmBody', { name: suspending?.fullName ?? '' })}
        confirmLabel={t('users.suspend')}
        variant="danger"
        loading={setStatus.isPending}
        onConfirm={() => suspending && setStatus.mutate({ user: suspending, status: 'SUSPENDED' })}
        onClose={() => setSuspending(null)}
      />
    </Card>
  );
}

function MatrixTab() {
  const { users } = useRepositories();
  const client = useQueryClient();
  const toast = useToast();
  const matrix = useQuery({ queryKey: ['permissionMatrix'], queryFn: () => users.getPermissionMatrix() });
  const toggle = useMutation({
    mutationFn: ({ role, permission, enabled }: { role: RoleId; permission: Permission; enabled: boolean }) => users.setPermission(role, permission, enabled),
    onSuccess: (data) => {
      client.setQueryData(['permissionMatrix'], data);
      toast.success(t('users.matrixSaved'));
      void client.invalidateQueries({ queryKey: ['session'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Card padded={false} title={t('users.tabMatrix')}>
      <QueryState query={matrix} skeleton={<div className="p-6"><PanelSkeleton lines={10} /></div>}>
        {(data) => (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">{t('users.tabMatrix')}</caption>
              <thead>
                <tr className="border-b border-border bg-bg">
                  <th scope="col" className="px-4 py-3 text-start font-semibold text-textMuted">
                    {t('users.permission')}
                  </th>
                  {ROLE_IDS.map((role) => (
                    <th key={role} scope="col" className="px-2 py-3 text-center font-semibold text-textMuted">
                      {t(`roles.${role}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((permission) => (
                  <tr key={permission} className="border-b border-border last:border-b-0">
                    <th scope="row" className="px-4 py-2 text-start font-medium text-text">
                      {t(`permissions.${permission}`)}
                    </th>
                    {ROLE_IDS.map((role) => {
                      const locked = role === 'SYSTEM_ADMIN' && permission === 'manage_permissions';
                      return (
                        <td key={role} className="px-2 py-1 text-center">
                          <Toggle
                            checked={data[role].includes(permission)}
                            disabled={locked || toggle.isPending}
                            label={locked ? t('users.matrixLockedHint') : t('users.matrixToggle', { permission: t(`permissions.${permission}`), role: t(`roles.${role}`) })}
                            onChange={(enabled) => toggle.mutate({ role, permission, enabled })}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </QueryState>
    </Card>
  );
}

export default function UsersPage() {
  const canMatrix = useCan('manage_permissions');
  const [tab, setTab] = useState<'users' | 'matrix'>('users');
  return (
    <div>
      <Tabs
        label={t('users.title')}
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'users' as const, label: t('users.tabUsers') },
          ...(canMatrix ? [{ value: 'matrix' as const, label: t('users.tabMatrix') }] : []),
        ]}
      />
      {tab === 'matrix' && canMatrix ? <MatrixTab /> : <UsersTab />}
    </div>
  );
}
