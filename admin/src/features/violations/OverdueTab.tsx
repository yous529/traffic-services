import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { formatDate, formatMoney, fullName } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useRepositories } from '../../data';
import type { OverdueCitizen } from '../../domain/models';
import { Card } from '../../components/ui/layout';
import { Button } from '../../components/ui/Button';
import { TextArea } from '../../components/ui/fields';
import { ConfirmDialog } from '../../components/ui/overlays';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState, PanelSkeleton, QueryState } from '../../components/ui/states';
import { useToast } from '../../components/ui/toast-context';

type Action = { kind: 'suspend' | 'reinstate'; row: OverdueCitizen } | null;

/** Collections: citizens with violations unpaid past the grace period, and account suspension. */
export function OverdueTab() {
  const { violations } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const overdue = useQuery({ queryKey: ['collections-overdue'], queryFn: () => violations.overdue() });
  const [action, setAction] = useState<Action>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === 'suspend') {
        await violations.suspendForNonPayment(action.row.citizenId, note.trim() || undefined);
        toast.success(t('violations.suspended'));
      } else {
        await violations.reinstate(action.row.citizenId);
        toast.success(t('violations.reinstated'));
      }
      setAction(null);
      setNote('');
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card padded={false}>
      <QueryState query={overdue} skeleton={<PanelSkeleton lines={6} />}>
        {(data) => (
          <>
            <p className="px-6 pt-4 text-sm text-textMuted">{t('violations.overdueHint', { days: data.graceDays })}</p>
            {data.items.length === 0 ? (
              <EmptyState title={t('violations.noOverdue')} body="" />
            ) : (
              <table className="w-full text-start text-sm">
                <caption className="sr-only">{t('violations.overdueTab')}</caption>
                <thead>
                  <tr className="border-b border-border text-textMuted">
                    {[t('common.fullName'), t('common.nationalId'), t('violations.overdueCount'), t('violations.overdueAmount'), t('violations.oldest'), t('violations.accountStatus'), ''].map((h, i) => (
                      <th key={i} scope="col" className="px-4 py-3 text-start font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.citizenId} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-text">{fullName(row.name)}</td>
                      <td className="px-4 py-3" dir="ltr">
                        {row.nationalId}
                      </td>
                      <td className="px-4 py-3">{row.overdueCount}</td>
                      <td className="px-4 py-3 font-semibold text-text">{formatMoney(row.overdueAmount)}</td>
                      <td className="px-4 py-3">{formatDate(row.oldestAt)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge kind="account" value={row.accountStatus} />
                      </td>
                      <td className="px-4 py-3 text-end">
                        {row.accountStatus === 'ACTIVE' ? (
                          <Button size="sm" variant="danger" onClick={() => setAction({ kind: 'suspend', row })}>
                            {t('violations.suspend')}
                          </Button>
                        ) : row.accountStatus === 'SUSPENDED' ? (
                          <Button size="sm" variant="secondary" onClick={() => setAction({ kind: 'reinstate', row })}>
                            {t('violations.reinstate')}
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </QueryState>
      <ConfirmDialog
        open={action !== null}
        title={
          action?.kind === 'suspend'
            ? t('violations.suspendTitle', { name: action ? fullName(action.row.name) : '' })
            : t('violations.reinstateTitle', { name: action ? fullName(action.row.name) : '' })
        }
        body={
          action?.kind === 'suspend' ? (
            <div className="flex flex-col gap-3">
              <p>{t('violations.suspendBody')}</p>
              <TextArea label={t('violations.suspendNote')} value={note} onChange={setNote} rows={2} />
            </div>
          ) : (
            t('violations.reinstateBody')
          )
        }
        confirmLabel={action?.kind === 'suspend' ? t('violations.suspend') : t('violations.reinstate')}
        variant={action?.kind === 'suspend' ? 'danger' : 'primary'}
        loading={busy}
        onConfirm={() => void confirm()}
        onClose={() => setAction(null)}
      />
    </Card>
  );
}
