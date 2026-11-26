import { t } from '../i18n';
import { useForm } from '../lib/useForm';
import { Button } from './ui/Button';
import { SelectField, TextArea } from './ui/fields';
import { Modal } from './ui/overlays';

const CUSTOM = 'custom';

/** Rejection with a preset reason or free text (accounts + licence requests). */
export function RejectReasonModal({
  open,
  title,
  reasons,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  reasons: { value: string; label: string }[];
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
}) {
  const form = useForm(
    { preset: '', text: '' },
    {
      preset: (v) => (v ? null : t('validation.reasonRequired')),
      text: (v, all) => (all.preset === CUSTOM && v.trim().length < 5 ? t('validation.reasonRequired') : null),
    },
  );
  const submit = form.handleSubmit(async (values) => {
    const reason = values.preset === CUSTOM ? values.text.trim() : (reasons.find((r) => r.value === values.preset)?.label ?? '');
    await onSubmit(reason);
    form.reset({ preset: '', text: '' });
  });
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={form.submitting}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" loading={form.submitting} onClick={() => void submit()}>
            {t('accounts.reject')}
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <SelectField
          label={t('accounts.reasonPreset')}
          value={form.values.preset}
          onChange={(v) => form.setValue('preset', v)}
          onBlur={() => form.blur('preset')}
          error={form.errors.preset}
          placeholder={t('common.select')}
          options={reasons}
          required
        />
        {form.values.preset === CUSTOM && (
          <TextArea
            label={t('accounts.reasonText')}
            value={form.values.text}
            onChange={(v) => form.setValue('text', v)}
            onBlur={() => form.blur('text')}
            error={form.errors.text}
            required
          />
        )}
      </form>
    </Modal>
  );
}
