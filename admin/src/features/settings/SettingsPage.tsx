import { useQuery } from '@tanstack/react-query';
import { t } from '../../i18n';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { intInRange, required } from '../../lib/validation';
import { useRepositories } from '../../data';
import type { Settings, SmsTemplate } from '../../domain/models';
import { Card } from '../../components/ui/layout';
import { NumberField, TextArea, TextField } from '../../components/ui/fields';
import { Button } from '../../components/ui/Button';
import { PanelSkeleton, QueryState } from '../../components/ui/states';
import { useToast } from '../../components/ui/toast-context';

const VARIABLES = ['{name}', '{date}', '{request_no}'] as const;

function renderPreview(body: string) {
  return body
    .replaceAll('{name}', t('settings.previewName'))
    .replaceAll('{date}', t('settings.previewDate'))
    .replaceAll('{request_no}', t('settings.previewRequestNo'));
}

const phoneLike = (v: string) => (/^\d{3,10}$/.test(v.trim()) ? null : t('settings.contactNumberInvalid'));

function SettingsForm({ settings }: { settings: Settings }) {
  const { settings: repo } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const form = useForm(
    {
      licenseValidityYears: String(settings.licenseValidityYears),
      minAgeA: String(settings.minAgeA),
      minAgeB: String(settings.minAgeB),
      retestWaitDays: String(settings.retestWaitDays),
      criminalCertValidityDays: String(settings.criminalCertValidityDays),
      birthCertValidityDays: String(settings.birthCertValidityDays),
      paymentGraceDays: String(settings.paymentGraceDays),
      emergencyNumber: settings.emergencyNumber,
      contactNumber: settings.contactNumber,
      templates: settings.smsTemplates,
    },
    {
      licenseValidityYears: intInRange(1, 20),
      minAgeA: intInRange(16, 30),
      minAgeB: (v, values) => intInRange(Number(values.minAgeA) || 16, 30)(v, values),
      retestWaitDays: intInRange(1, 60),
      criminalCertValidityDays: intInRange(30, 730),
      birthCertValidityDays: intInRange(30, 1825),
      paymentGraceDays: intInRange(1, 365),
      emergencyNumber: phoneLike,
      contactNumber: phoneLike,
      templates: (list: SmsTemplate[]) => (list.some((tpl) => required(tpl.body, undefined)) ? t('validation.required') : null),
    },
  );

  const submit = form.handleSubmit(async (v) => {
    try {
      await repo.update({
        licenseValidityYears: Number(v.licenseValidityYears),
        minAgeA: Number(v.minAgeA),
        minAgeB: Number(v.minAgeB),
        retestWaitDays: Number(v.retestWaitDays),
        criminalCertValidityDays: Number(v.criminalCertValidityDays),
        birthCertValidityDays: Number(v.birthCertValidityDays),
        paymentGraceDays: Number(v.paymentGraceDays),
        emergencyNumber: v.emergencyNumber.trim(),
        contactNumber: v.contactNumber.trim(),
        smsTemplates: v.templates,
      });
      toast.success(t('settings.saved'));
      void invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  const numberField = (name: 'licenseValidityYears' | 'minAgeA' | 'minAgeB' | 'retestWaitDays' | 'criminalCertValidityDays' | 'birthCertValidityDays' | 'paymentGraceDays') => (
    <NumberField label={t(`settings.${name}`)} value={form.values[name]} onChange={(v) => form.setValue(name, v)} onBlur={() => form.blur(name)} error={form.errors[name]} inputMode="numeric" required />
  );

  const setTemplate = (id: string, body: string) => form.setValue('templates', form.values.templates.map((tpl) => (tpl.id === id ? { ...tpl, body } : tpl)));

  return (
    <form className="flex flex-col gap-6" onSubmit={submit} noValidate>
      <Card title={t('settings.sectionRules')}>
        <div className="grid grid-cols-3 gap-4">
          {numberField('licenseValidityYears')}
          {numberField('minAgeA')}
          {numberField('minAgeB')}
          {numberField('retestWaitDays')}
          {numberField('criminalCertValidityDays')}
          {numberField('birthCertValidityDays')}
            {numberField('paymentGraceDays')}
        </div>
      </Card>
      <Card title={t('settings.sectionContacts')}>
        <div className="grid grid-cols-3 gap-4">
          <TextField label={t('settings.emergencyNumber')} value={form.values.emergencyNumber} onChange={(v) => form.setValue('emergencyNumber', v)} onBlur={() => form.blur('emergencyNumber')} error={form.errors.emergencyNumber} inputMode="numeric" ltr required />
          <TextField label={t('settings.contactNumber')} hint={t('settings.contactHint')} value={form.values.contactNumber} onChange={(v) => form.setValue('contactNumber', v)} onBlur={() => form.blur('contactNumber')} error={form.errors.contactNumber} inputMode="numeric" ltr required />
        </div>
      </Card>
      <Card title={t('settings.sectionSms')}>
        <div className="flex flex-col gap-6">
          {form.values.templates.map((tpl) => (
            <div key={tpl.id} className="grid grid-cols-2 gap-4 border-b border-border pb-6 last:border-b-0 last:pb-0">
              <div className="flex flex-col gap-2">
                <TextArea label={tpl.title} value={tpl.body} onChange={(v) => setTemplate(tpl.id, v)} rows={3} error={tpl.body.trim() ? undefined : form.errors.templates} required />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-textMuted">{t('settings.variables')}</span>
                  {VARIABLES.map((variable) => (
                    <Button key={variable} type="button" variant="secondary" size="sm" aria-label={t('settings.insertVariable', { variable })} onClick={() => setTemplate(tpl.id, `${tpl.body} ${variable}`)}>
                      <span dir="ltr">{variable}</span>
                    </Button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-text">{t('settings.preview')}</span>
                <p className="rounded-card border border-border bg-bg p-4 text-sm text-text" aria-live="polite">
                  {renderPreview(tpl.body)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="sticky bottom-0 flex justify-end border-t border-border bg-bg py-4">
        <Button type="submit" loading={form.submitting}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { settings } = useRepositories();
  const query = useQuery({ queryKey: ['settings'], queryFn: () => settings.get() });
  return (
    <div>
      <QueryState query={query} skeleton={<PanelSkeleton lines={12} />}>
        {(data) => <SettingsForm settings={data} />}
      </QueryState>
    </div>
  );
}
