import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { formatDate, formatDateTime, fullName } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useRepositories } from '../../data';
import { CORRECTION_STATUSES, type CorrectionStatus } from '../../domain/enums';
import type { ProfileCorrection } from '../../domain/models';
import { Card } from '../../components/ui/layout';
import { Button } from '../../components/ui/Button';
import { SelectField, TextArea } from '../../components/ui/fields';
import { ConfirmDialog, Modal } from '../../components/ui/overlays';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { EmptyState, PanelSkeleton, QueryState } from '../../components/ui/states';
import { useToast } from '../../components/ui/toast-context';

/** One row of the current-vs-requested comparison; unchanged values are shown muted. */
function Change({ label, current, requested }: { label: string; current: string; requested?: string | undefined }) {
  const changed = requested !== undefined && requested !== current;
  return (
    <div className="grid grid-cols-3 gap-3 border-b border-border py-2 text-sm last:border-0">
      <span className="text-textMuted">{label}</span>
      <span className={changed ? 'text-textMuted line-through' : 'text-text'} dir="auto">
        {current}
      </span>
      <span className={changed ? 'font-semibold text-text' : 'text-textMuted'} dir="auto">
        {changed ? requested : t('accounts.noChange')}
      </span>
    </div>
  );
}

function CorrectionCard({ c }: { c: ProfileCorrection }) {
  const { users } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [approving, setApproving] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      setApproving(false);
      setRejecting(false);
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={fullName(c.current.name)}
      actions={
        <>
          <StatusBadge kind="correction" value={c.status} />
          {c.status === 'PENDING' && (
            <>
              <Button size="sm" onClick={() => setApproving(true)}>
                {t('accounts.approveCorrection')}
              </Button>
              <Button size="sm" variant="danger" onClick={() => setRejecting(true)}>
                {t('accounts.rejectCorrection')}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3 pb-2 text-xs font-semibold text-textMuted">
        <span />
        <span>{t('accounts.current')}</span>
        <span>{t('accounts.requested')}</span>
      </div>
      <Change label={t('common.fullName')} current={fullName(c.current.name)} requested={c.requested.name ? fullName(c.requested.name) : undefined} />
      <Change label={t('common.nationalId')} current={c.current.nationalId} requested={c.requested.nationalId} />
      <Change
        label={t('accounts.birthDate')}
        current={formatDate(c.current.birthDate)}
        requested={c.requested.birthDate ? formatDate(c.requested.birthDate) : undefined}
      />
      <p className="mt-3 text-sm text-text">
        <span className="text-textMuted">{t('accounts.correctionReason')}: </span>
        {c.reason}
      </p>
      <p className="mt-1 text-xs text-textMuted">{formatDateTime(c.createdAt)}</p>
      {c.rejectionReason && <p className="mt-2 text-sm text-danger">{c.rejectionReason}</p>}

      <ConfirmDialog
        open={approving}
        title={t('accounts.approveCorrection')}
        body={t('accounts.correctionApproved')}
        loading={busy}
        onConfirm={() => void run(() => users.approveCorrection(c.id), t('accounts.correctionApproved'))}
        onClose={() => setApproving(false)}
      />
      <Modal
        open={rejecting}
        title={t('accounts.rejectCorrectionTitle')}
        onClose={() => setRejecting(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={() => void run(() => users.rejectCorrection(c.id, reason.trim()), t('accounts.correctionRejected'))}>
              {t('accounts.rejectCorrection')}
            </Button>
          </>
        }
      >
        <TextArea label={t('accounts.rejectionReason')} value={reason} onChange={setReason} required rows={3} />
      </Modal>
    </Card>
  );
}

/** Corrections of identity data (name, national number, birth date) requested by citizens. */
export function CorrectionsTab() {
  const { users } = useRepositories();
  const [status, setStatus] = useState<CorrectionStatus | ''>('PENDING');
  const query = useQuery({ queryKey: ['corrections', status], queryFn: () => users.listCorrections(status || undefined) });
  return (
    <div className="flex flex-col gap-4">
      <div className="w-sidebarWidth">
        <SelectField
          label={t('common.status')}
          value={status}
          onChange={(v) => setStatus(v as CorrectionStatus | '')}
          placeholder={t('common.all')}
          options={CORRECTION_STATUSES.map((s) => ({ value: s, label: t(`enums.correctionStatus.${s}`) }))}
        />
      </div>
      <QueryState query={query} skeleton={<PanelSkeleton lines={6} />}>
        {(rows) =>
          rows.length === 0 ? (
            <Card>
              <EmptyState title={t('accounts.noCorrections')} body="" />
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              {rows.map((c) => (
                <CorrectionCard key={c.id} c={c} />
              ))}
            </div>
          )
        }
      </QueryState>
    </div>
  );
}
