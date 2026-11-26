import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { formatDate, formatTime, weekdayName } from '../../lib/format';
import { useForm } from '../../lib/useForm';
import { useRepositories } from '../../data';
import type { ExamType } from '../../domain/enums';
import type { ExamSlot, IsoDate } from '../../domain/models';
import { Button } from '../../components/ui/Button';
import { RadioGroup } from '../../components/ui/fields';
import { Modal } from '../../components/ui/overlays';
import { EmptyState, PanelSkeleton, QueryState } from '../../components/ui/states';

/** Pick an available exam slot (shows booked/capacity) — used by approval and manual assignment. */
export function SlotPickerModal({
  open,
  title,
  hint,
  type,
  from,
  confirmLabel,
  onClose,
  onPick,
}: {
  open: boolean;
  title: string;
  hint?: string;
  type: ExamType;
  from: IsoDate;
  confirmLabel: string;
  onClose: () => void;
  onPick: (slot: ExamSlot) => Promise<void>;
}) {
  const { exams } = useRepositories();
  const slots = useQuery({ queryKey: ['availableSlots', type, from], queryFn: () => exams.listAvailableSlots(type, from), enabled: open });
  const form = useForm({ slotId: '' }, { slotId: (v) => (v ? null : t('validation.required')) });
  const submit = form.handleSubmit(async ({ slotId }) => {
    const slot = slots.data?.find((s) => s.id === slotId);
    if (slot) await onPick(slot);
  });

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            {t('common.cancel')}
          </Button>
          <Button loading={form.submitting} disabled={!slots.data?.length} onClick={() => void submit()}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {hint && <p className="mb-4 text-sm text-textMuted">{hint}</p>}
      <QueryState
        query={slots}
        skeleton={<PanelSkeleton lines={4} />}
        isEmpty={(data) => data.length === 0}
        empty={<EmptyState title={t('exams.noAvailableSlots', { date: formatDate(from) })} body="" />}
      >
        {(data) => (
          <RadioGroup
            legend={t('common.date')}
            name="slot"
            value={form.values.slotId}
            onChange={(v) => form.setValue('slotId', v)}
            error={form.errors.slotId}
            options={data.map((s) => ({
              value: s.id,
              label: `${weekdayName(s.date)} ${formatDate(s.date)} — ${formatTime(s.time)}`,
              description: `${s.center} • ${t('licenses.slotCapacity', { booked: s.booked, capacity: s.capacity })}`,
            }))}
          />
        )}
      </QueryState>
    </Modal>
  );
}
