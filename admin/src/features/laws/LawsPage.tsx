import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { t } from '../../i18n';
import { formatMoney } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { all, intInRange, money, required } from '../../lib/validation';
import { apiErrorCode } from '../../data/errors';
import { useRepositories } from '../../data';
import type { LawArticle } from '../../domain/models';
import { Card, PageHeader } from '../../components/ui/layout';
import { DataTable, TableToolbar, type Column } from '../../components/ui/DataTable';
import { useListState } from '../../components/ui/useListState';
import { NumberField, SelectField, TextArea, TextField } from '../../components/ui/fields';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ConfirmDialog, Modal } from '../../components/ui/overlays';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';

export const LAW_TOPICS = ['speed', 'signals', 'documents', 'safety', 'parking', 'load'] as const;
const topicLabel = (topic: string) => (LAW_TOPICS as readonly string[]).includes(topic) ? t(`laws.topics.${topic as 'speed'}`) : topic;

function LawModal({ law, onClose }: { law: LawArticle | null; onClose: () => void }) {
  const { laws } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const form = useForm(
    {
      number: law ? String(law.number) : '',
      topic: law?.topic ?? '',
      title: law?.title ?? '',
      text: law?.text ?? '',
      fine: law ? law.fine.toFixed(3) : '',
    },
    {
      number: intInRange(1, 999),
      topic: required,
      title: required,
      text: all(required, (v) => (v.trim().length < 10 ? t('validation.required') : null)),
      fine: money,
    },
  );
  const submit = form.handleSubmit(async (v) => {
    const input = { number: Number(v.number), topic: v.topic, title: v.title.trim(), text: v.text.trim(), fine: Number(v.fine) };
    try {
      if (law) await laws.update(law.id, input);
      else await laws.create(input);
      toast.success(t('laws.saved'));
      onClose();
      void invalidate();
    } catch (e) {
      if (apiErrorCode(e) === 'CONFLICT') form.setFieldError('number', t('laws.duplicateNumber'));
      else toast.error(errorMessage(e));
    }
  });
  return (
    <Modal
      open
      wide
      title={law ? t('laws.editTitle', { number: law.number }) : t('laws.addTitle')}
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
        <div className="grid grid-cols-3 gap-4">
          <NumberField label={t('laws.number')} value={form.values.number} onChange={(v) => form.setValue('number', v)} onBlur={() => form.blur('number')} error={form.errors.number} required />
          <SelectField label={t('laws.topic')} value={form.values.topic} onChange={(v) => form.setValue('topic', v)} onBlur={() => form.blur('topic')} error={form.errors.topic} placeholder={t('common.select')} options={LAW_TOPICS.map((tp) => ({ value: tp, label: t(`laws.topics.${tp}`) }))} required />
          <NumberField label={t('laws.fine')} hint={t('laws.fineHint')} value={form.values.fine} onChange={(v) => form.setValue('fine', v)} onBlur={() => form.blur('fine')} error={form.errors.fine} required />
        </div>
        <TextField label={t('laws.articleTitle')} value={form.values.title} onChange={(v) => form.setValue('title', v)} onBlur={() => form.blur('title')} error={form.errors.title} required />
        <TextArea label={t('laws.text')} value={form.values.text} onChange={(v) => form.setValue('text', v)} onBlur={() => form.blur('text')} error={form.errors.text} rows={5} required />
      </form>
    </Modal>
  );
}

export default function LawsPage() {
  const { laws } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const list = useListState();
  const [editing, setEditing] = useState<LawArticle | 'new' | null>(null);
  const [disabling, setDisabling] = useState<LawArticle | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useQuery({ queryKey: ['laws', list.params], queryFn: () => laws.list(list.params), placeholderData: keepPreviousData });

  const setActive = async (law: LawArticle, active: boolean) => {
    setBusy(true);
    try {
      await laws.setActive(law.id, active);
      toast.success(t('laws.toggled'));
      setDisabling(null);
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<LawArticle>[] = [
    { key: 'number', header: t('laws.number'), sortable: true, render: (l) => l.number },
    { key: 'topic', header: t('laws.topic'), sortable: true, render: (l) => topicLabel(l.topic) },
    { key: 'title', header: t('laws.articleTitle'), sortable: true, render: (l) => l.title },
    { key: 'fine', header: t('laws.fine'), sortable: true, render: (l) => formatMoney(l.fine) },
    { key: 'status', header: t('common.status'), render: (l) => <StatusBadge kind="law" value={l.active ? 'active' : 'disabled'} /> },
    {
      key: 'actions',
      header: t('common.actions'),
      render: (l) => (
        <div className="flex gap-2">
          <Button variant="text" size="sm" icon={<Pencil size={16} aria-hidden />} onClick={() => setEditing(l)} aria-label={`${t('common.edit')} ${t('violations.articleLabel', { number: l.number })}`}>
            {t('common.edit')}
          </Button>
          {l.active ? (
            <Button variant="text" size="sm" onClick={() => setDisabling(l)}>
              {t('laws.disable')}
            </Button>
          ) : (
            <Button variant="text" size="sm" disabled={busy} onClick={() => void setActive(l, true)}>
              {t('laws.enable')}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader actions={
          <Button icon={<Plus size={18} aria-hidden />} onClick={() => setEditing('new')}>
            {t('laws.add')}
          </Button>
        }
      />
      <Card padded={false}>
        <TableToolbar list={list} searchPlaceholder={t('laws.searchPlaceholder')}>
          <div className="w-sidebarWidth">
            <SelectField label={t('laws.topic')} value={list.filters.topic ?? ''} onChange={(v) => list.setFilter('topic', v)} placeholder={t('common.all')} options={LAW_TOPICS.map((tp) => ({ value: tp, label: t(`laws.topics.${tp}`) }))} />
          </div>
          <div className="w-sidebarWidth">
            <SelectField
              label={t('common.status')}
              value={list.filters.active ?? ''}
              onChange={(v) => list.setFilter('active', v)}
              placeholder={t('common.all')}
              options={[
                { value: 'true', label: t('laws.active') },
                { value: 'false', label: t('laws.disabled') },
              ]}
            />
          </div>
        </TableToolbar>
        <DataTable caption={t('laws.title')} columns={columns} query={query} list={list} rowKey={(l) => l.id} />
      </Card>
      {editing && <LawModal law={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={disabling !== null}
        title={t('laws.disableConfirmTitle', { number: disabling?.number ?? '' })}
        body={t('laws.disableConfirmBody')}
        confirmLabel={t('laws.disable')}
        variant="danger"
        loading={busy}
        onConfirm={() => disabling && void setActive(disabling, false)}
        onClose={() => setDisabling(null)}
      />
    </div>
  );
}
