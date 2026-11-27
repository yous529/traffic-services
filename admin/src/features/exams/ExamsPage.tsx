import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { addDays, formatDate, formatTime, fullName, parseDisplayDate, todayIso, weekStart, weekdayName } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { all, displayDate, intInRange, required } from '../../lib/validation';
import { useRepositories } from '../../data';
import type { ExamResult, ExamType } from '../../domain/enums';
import type { AwaitingSlotItem, ExamSlot, PendingExamResult, RecordResultOutcome } from '../../domain/models';
import type { Tone } from '../../domain/status';
import { Alert, Card, PageHeader } from '../../components/ui/layout';
import { Button, IconButton } from '../../components/ui/Button';
import { DateField, NumberField, RadioGroup, SelectField } from '../../components/ui/fields';
import { Modal } from '../../components/ui/overlays';
import { EmptyState, LoadingRegion, PanelSkeleton, QueryState, SkeletonBlock } from '../../components/ui/states';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { useToast } from '../../components/ui/toast-context';
import { SlotPickerModal } from './SlotPickerModal';

const TYPE_STYLE: Record<ExamType, string> = {
  EYE: 'border-s-4 border-s-primary bg-primary/14',
  DRIVING: 'border-s-4 border-s-police bg-police/14',
};

const TIMES = Array.from({ length: 15 }, (_, i) => {
  const minutes = 8 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

function Legend() {
  return (
    <div className="flex items-center gap-4 text-sm text-text" aria-label={t('exams.legend')}>
      {(['EYE', 'DRIVING'] as const).map((type) => (
        <span key={type} className="flex items-center gap-2">
          <span aria-hidden className={cx('h-4 w-6 rounded-field', TYPE_STYLE[type])} />
          {t(`enums.examType.${type}`)}
        </span>
      ))}
    </div>
  );
}

function WeekCalendar({ start, slots }: { start: string; slots: ExamSlot[] }) {
  const today = todayIso();
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div className="grid grid-cols-7 gap-2">
      {days.map((day) => {
        const daySlots = slots.filter((s) => s.date === day);
        return (
          <section key={day} aria-label={`${weekdayName(day)} ${formatDate(day)}`} className={cx('flex min-h-calendarSlotMinHeight flex-col gap-2 rounded-field border p-2', day === today ? 'border-primary bg-surface' : 'border-border bg-bg')}>
            <header className="flex flex-col items-center border-b border-border pb-2">
              <span className="text-sm font-semibold text-text">{weekdayName(day)}</span>
              <span className={cx('text-xs', day === today ? 'font-bold text-primary' : 'text-textMuted')}>{formatDate(day)}</span>
            </header>
            {daySlots.length === 0 ? (
              <span className="mt-4 text-center text-xs text-textMuted">{t('exams.noSlotsDay')}</span>
            ) : (
              daySlots.map((slot) => (
                <article key={slot.id} className={cx('flex flex-col gap-1 rounded-field p-2 text-xs text-text', TYPE_STYLE[slot.type])}>
                  <span className="font-semibold">{t(`enums.examType.${slot.type}`)}</span>
                  <span>{formatTime(slot.time)}</span>
                  <span className="text-textMuted">{slot.center}</span>
                  <span className="font-bold" aria-label={t('exams.bookedLabel', { booked: slot.booked, capacity: slot.capacity })}>
                    {t('exams.booked', { booked: slot.booked, capacity: slot.capacity })}
                  </span>
                </article>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}

function AddSlotModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { exams } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const centers = useQuery({ queryKey: ['centers'], queryFn: () => exams.listCenters(), enabled: open });
  const initial = { type: 'EYE' as ExamType | '', date: '', time: '09:00', center: '', capacity: '20' };
  const form = useForm(initial, {
    type: (v) => (v ? null : t('validation.required')),
    date: all(required, displayDate, (v) => ((parseDisplayDate(v) ?? '') < todayIso() ? t('validation.date') : null)),
    time: required,
    center: required,
    capacity: intInRange(1, 100),
  });
  const submit = form.handleSubmit(async (v) => {
    try {
      await exams.createSlot({ type: v.type || 'EYE', date: parseDisplayDate(v.date) ?? todayIso(), time: v.time, center: v.center, capacity: Number(v.capacity) });
      toast.success(t('exams.slotAdded'));
      form.reset(initial);
      onClose();
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });
  return (
    <Modal
      open={open}
      title={t('exams.addSlotTitle')}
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
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <RadioGroup
          legend={t('exams.examType')}
          name="slot-type"
          value={form.values.type}
          onChange={(v) => form.setValue('type', v)}
          error={form.errors.type}
          options={[
            { value: 'EYE', label: t('enums.examType.EYE') },
            { value: 'DRIVING', label: t('enums.examType.DRIVING') },
          ]}
        />
        <div className="grid grid-cols-2 gap-4">
          <DateField label={t('common.date')} value={form.values.date} onChange={(v) => form.setValue('date', v)} onBlur={() => form.blur('date')} error={form.errors.date} required />
          <SelectField label={t('common.time')} value={form.values.time} onChange={(v) => form.setValue('time', v)} options={TIMES.map((time) => ({ value: time, label: formatTime(time) }))} required />
        </div>
        <SelectField
          label={t('common.center')}
          value={form.values.center}
          onChange={(v) => form.setValue('center', v)}
          onBlur={() => form.blur('center')}
          error={form.errors.center}
          placeholder={t('common.select')}
          options={(centers.data ?? []).map((c) => ({ value: c, label: c }))}
          required
        />
        <NumberField label={t('exams.capacity')} value={form.values.capacity} onChange={(v) => form.setValue('capacity', v)} onBlur={() => form.blur('capacity')} error={form.errors.capacity} required />
      </form>
    </Modal>
  );
}

function RecordResultModal({ item, onClose, onOutcome }: { item: PendingExamResult; onClose: () => void; onOutcome: (o: RecordResultOutcome) => void }) {
  const { exams } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const form = useForm({ result: '' as ExamResult | '' }, { result: (v) => (v ? null : t('validation.required')) });
  const submit = form.handleSubmit(async ({ result }) => {
    if (!result) return;
    try {
      const outcome = await exams.recordResult(item.booking.id, result);
      onOutcome(outcome);
      onClose();
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });
  return (
    <Modal
      open
      title={t('exams.resultTitle', { exam: t(`enums.examType.${item.booking.type}`), requestNo: item.request.requestNo })}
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
      <p className="mb-4 text-base text-text">{fullName(item.citizenName)}</p>
      <RadioGroup
        legend={t('exams.result')}
        name="exam-result"
        columns={3}
        value={form.values.result}
        onChange={(v) => form.setValue('result', v)}
        error={form.errors.result}
        options={[
          { value: 'PASS', label: t('enums.examResult.PASS') },
          { value: 'FAIL', label: t('enums.examResult.FAIL') },
          { value: 'ABSENT', label: t('enums.examResult.ABSENT') },
        ]}
      />
    </Modal>
  );
}

function outcomeMessage(o: RecordResultOutcome): { tone: Tone; text: string } {
  switch (o.kind) {
    case 'EYE_PASS_BOOKED':
      return { tone: 'success', text: t('exams.eyePassBooked', { date: formatDate(o.drivingDate), time: formatTime(o.drivingTime) }) };
    case 'EYE_PASS_NO_SLOT':
      return { tone: 'warning', text: t('exams.eyePassNoSlot') };
    case 'DRIVING_PASS':
      return { tone: 'success', text: t('exams.drivingPass', { date: formatDate(o.issueDate) }) };
    case 'FAILED':
      return { tone: 'warning', text: t('exams.failed', { date: formatDate(o.retryFrom) }) };
  }
}

function AwaitingList({ items, onAssign }: { items: AwaitingSlotItem[]; onAssign: (item: AwaitingSlotItem) => void }) {
  const today = todayIso();
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.requestId} className="flex flex-col gap-2 rounded-field border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-text">{fullName(item.citizenName)}</span>
            <span className="text-xs text-textMuted" dir="ltr">
              {item.requestNo}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-text">
            <span className={cx('rounded-pill px-2 py-1', TYPE_STYLE[item.examType])}>{t(`enums.examType.${item.examType}`)}</span>
            <span>{t(`enums.category.${item.category}`)}</span>
            {item.isRetake && <span className="rounded-pill bg-warning/14 px-2 py-1">{t('exams.retake')}</span>}
            {item.isPostponed && <span className="rounded-pill bg-accent/14 px-2 py-1">{t('exams.postponed')}</span>}
          </div>
          <span className="text-xs text-textMuted">
            {item.availableFrom > today ? t('exams.notYetAvailable', { date: formatDate(item.availableFrom) }) : t('exams.availableFrom', { date: formatDate(item.availableFrom) })}
          </span>
          <Button variant="secondary" size="sm" onClick={() => onAssign(item)} className="self-start">
            {t('exams.assign')}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export default function ExamsPage() {
  const { exams } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const [start, setStart] = useState(() => weekStart(todayIso()));
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState<AwaitingSlotItem | null>(null);
  const [recording, setRecording] = useState<PendingExamResult | null>(null);
  const [lastOutcome, setLastOutcome] = useState<{ tone: Tone; text: string } | null>(null);
  const end = addDays(start, 6);

  const slots = useQuery({ queryKey: ['slots', start], queryFn: () => exams.listSlots(start, end) });
  const awaiting = useQuery({ queryKey: ['awaitingSlot'], queryFn: () => exams.listAwaitingSlot() });
  const pending = useQuery({ queryKey: ['pendingResults'], queryFn: () => exams.listPendingResults() });

  const columns: Column<PendingExamResult>[] = [
    { key: 'requestNo', header: t('common.requestNo'), render: (r) => <span dir="ltr">{r.request.requestNo}</span> },
    { key: 'name', header: t('common.fullName'), render: (r) => fullName(r.citizenName) },
    { key: 'type', header: t('exams.examType'), render: (r) => t(`enums.examType.${r.booking.type}`) },
    { key: 'date', header: t('common.date'), render: (r) => `${formatDate(r.booking.date)} ${formatTime(r.booking.time)}` },
    { key: 'center', header: t('common.center'), render: (r) => r.booking.center },
    {
      key: 'action',
      header: t('common.actions'),
      render: (r) => (
        <Button size="sm" onClick={() => setRecording(r)} aria-label={`${t('exams.recordResult')} — ${r.request.requestNo}`}>
          {t('exams.recordResult')}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader actions={
          <Button icon={<Plus size={18} aria-hidden />} onClick={() => setAdding(true)}>
            {t('exams.addSlot')}
          </Button>
        }
      />
      {lastOutcome && (
        <Alert tone={lastOutcome.tone} action={<IconButton label={t('common.close')} icon={<X size={16} aria-hidden />} onClick={() => setLastOutcome(null)} />}>
          {lastOutcome.text}
        </Alert>
      )}
      <div className="grid grid-cols-4 gap-4">
        <Card
          className="col-span-3"
          title={t('exams.calendar')}
          actions={
            <>
              <Legend />
              <IconButton label={t('exams.prevWeek')} icon={<ChevronRight size={20} aria-hidden />} onClick={() => setStart(addDays(start, -7))} />
              <Button variant="text" size="sm" onClick={() => setStart(weekStart(todayIso()))}>
                {t('exams.thisWeek')}
              </Button>
              <IconButton label={t('exams.nextWeek')} icon={<ChevronLeft size={20} aria-hidden />} onClick={() => setStart(addDays(start, 7))} />
            </>
          }
        >
          <p className="mb-3 text-sm text-textMuted">{t('exams.weekRange', { from: formatDate(start), to: formatDate(end) })}</p>
          <QueryState
            query={slots}
            skeleton={
              <LoadingRegion>
                <div className="grid grid-cols-7 gap-2">
                  {Array.from({ length: 7 }, (_, i) => (
                    <SkeletonBlock key={i} className="h-calendarSlotMinHeight" />
                  ))}
                </div>
              </LoadingRegion>
            }
          >
            {(data) => <WeekCalendar start={start} slots={data} />}
          </QueryState>
        </Card>
        <Card title={t('exams.awaitingSlot')}>
          <p className="mb-3 text-xs text-textMuted">{t('exams.awaitingSlotHint')}</p>
          <QueryState query={awaiting} skeleton={<PanelSkeleton lines={5} />} isEmpty={(d) => d.length === 0} empty={<EmptyState />}>
            {(data) => <AwaitingList items={data} onAssign={setAssigning} />}
          </QueryState>
        </Card>
      </div>
      <Card padded={false} title={t('exams.todayResults')}>
        <p className="px-6 pb-3 text-sm text-textMuted">{t('exams.todayResultsHint')}</p>
        <DataTable
          caption={t('exams.todayResults')}
          columns={columns}
          query={{ ...pending, data: pending.data ? { items: pending.data, total: pending.data.length, page: 1, pageSize: pending.data.length } : undefined }}
          rowKey={(r) => r.booking.id}
        />
      </Card>

      <AddSlotModal open={adding} onClose={() => setAdding(false)} />
      {assigning && (
        <SlotPickerModal
          open
          title={t('exams.assignTitle', { requestNo: assigning.requestNo })}
          type={assigning.examType}
          from={assigning.availableFrom > todayIso() ? assigning.availableFrom : todayIso()}
          confirmLabel={t('exams.assign')}
          onClose={() => setAssigning(null)}
          onPick={async (slot) => {
            try {
              await exams.assignSlot(assigning.requestId, slot.id);
              toast.success(t('exams.assigned', { date: formatDate(slot.date) }));
              setAssigning(null);
              void invalidate();
            } catch (e) {
              toast.error(errorMessage(e));
            }
          }}
        />
      )}
      {recording && (
        <RecordResultModal
          item={recording}
          onClose={() => setRecording(null)}
          onOutcome={(o) => {
            const message = outcomeMessage(o);
            setLastOutcome(message);
            if (message.tone === 'success') toast.success(message.text);
            else toast.warning(message.text);
          }}
        />
      )}
    </div>
  );
}
