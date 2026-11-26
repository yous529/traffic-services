import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { t } from '../../i18n';
import { colors, fontSize, layout } from '../../design/tokens';
import { addDays, formatDate, formatMoney, parseDisplayDate, todayIso } from '../../lib/format';
import { errorMessage } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { all, displayDate, required } from '../../lib/validation';
import { useRepositories } from '../../data';
import { CITIES, LICENSE_CATEGORIES, REPORT_TYPES, type City, type LicenseCategory, type ReportType } from '../../domain/enums';
import type { ReportParams, ReportResult } from '../../domain/models';
import { Card, Stepper } from '../../components/ui/layout';
import { DateField, SelectField } from '../../components/ui/fields';
import { Button } from '../../components/ui/Button';
import { PanelSkeleton, QueryState } from '../../components/ui/states';
import { useToast } from '../../components/ui/toast-context';

const axisTick = { fill: colors.textMuted, fontSize: Number.parseInt(fontSize.xs, 10) };
const chartHeight = Number.parseInt(layout.chartHeight, 10);

function translateLabel(result: ReportResult, label: string | number): string {
  const value = String(label);
  switch (result.labelEnum) {
    case 'requestType':
      return t(`enums.requestTypeShort.${value as 'NEW'}`);
    case 'examType':
      return t(`enums.examType.${value as 'EYE'}`);
    case 'incidentStatus':
      return t(`enums.incidentStatus.${value as 'NEW'}`);
    default:
      return value;
  }
}

function cell(result: ReportResult, column: ReportResult['columns'][number], value: string | number | undefined) {
  if (value === undefined) return t('common.noValue');
  if (column === 'label') return translateLabel(result, value);
  if (column === 'amount') return formatMoney(Number(value));
  if (column === 'share') return `${value}%`;
  return value;
}

function Preview({ params, onBack }: { params: ReportParams; onBack: () => void }) {
  const { reports } = useRepositories();
  const toast = useToast();
  const [exporting, setExporting] = useState<'PDF' | 'EXCEL' | null>(null);
  const result = useQuery({ queryKey: ['report', params], queryFn: () => reports.run(params) });

  const exportAs = async (format: 'PDF' | 'EXCEL') => {
    setExporting(format);
    try {
      await reports.export(params, format);
      toast.success(t('reports.exported', { format: format === 'PDF' ? 'PDF' : 'Excel' }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={`${t('reports.preview')} — ${t(`enums.reportType.${params.type}`)}`}
        actions={
          <>
            <Button variant="secondary" onClick={onBack}>
              {t('common.back')}
            </Button>
            <Button variant="secondary" icon={<FileText size={18} aria-hidden />} loading={exporting === 'PDF'} disabled={!result.data || exporting !== null} onClick={() => void exportAs('PDF')}>
              {t('reports.exportPdf')}
            </Button>
            <Button icon={<FileSpreadsheet size={18} aria-hidden />} loading={exporting === 'EXCEL'} disabled={!result.data || exporting !== null} onClick={() => void exportAs('EXCEL')}>
              {t('reports.exportExcel')}
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-textMuted">
          {`${t('reports.period')}: ${formatDate(params.from)} — ${formatDate(params.to)}`}
          {params.city ? ` • ${params.city}` : ''}
          {params.category ? ` • ${t(`enums.category.${params.category}`)}` : ''}
        </p>
        <QueryState query={result} skeleton={<PanelSkeleton lines={6} />} isEmpty={(r) => r.rows.length === 0}>
          {(r) => (
            <div className="grid grid-cols-2 gap-6">
              <table className="w-full border-collapse text-sm">
                <caption className="sr-only">{t('reports.preview')}</caption>
                <thead>
                  <tr className="border-b border-border bg-bg">
                    {r.columns.map((c) => (
                      <th key={c} scope="col" className="px-4 py-3 text-start font-semibold text-textMuted">
                        {t(`reports.columns.${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.rows.map((row, i) => (
                    <tr key={i} className="border-b border-border last:border-b-0">
                      {r.columns.map((c) => (
                        <td key={c} className="px-4 py-3 text-text">
                          {cell(r, c, row[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <figure dir="ltr" aria-label={t('reports.chart')} className="h-chartHeight">
                <ResponsiveContainer width="100%" height={chartHeight}>
                  <BarChart data={r.chart.map((d) => ({ name: translateLabel(r, d.label), value: d.value }))} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
                    <CartesianGrid stroke={colors.border} vertical={false} />
                    <XAxis dataKey="name" reversed tick={axisTick} interval={0} />
                    <YAxis orientation="right" tick={axisTick} width={40} />
                    <Tooltip />
                    <Bar dataKey="value" fill={colors.primary} radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </figure>
            </div>
          )}
        </QueryState>
      </Card>
    </div>
  );
}

export default function ReportsPage() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<ReportParams | null>(null);
  const form = useForm(
    { type: 'LICENSE_REQUESTS' as ReportType | '', from: formatDate(addDays(todayIso(), -30)), to: formatDate(todayIso()), city: '' as City | '', category: '' as LicenseCategory | '' },
    {
      type: (v) => (v ? null : t('validation.required')),
      from: all(required, displayDate),
      to: (v, values) => {
        const basic = all(required, displayDate)(v, values);
        if (basic) return basic;
        const from = parseDisplayDate(values.from);
        const to = parseDisplayDate(v);
        return from && to && from > to ? t('reports.rangeError') : null;
      },
    },
  );
  const next = form.handleSubmit((v) => {
    if (!v.type) return;
    setParams({
      type: v.type,
      from: parseDisplayDate(v.from) ?? todayIso(),
      to: parseDisplayDate(v.to) ?? todayIso(),
      ...(v.city ? { city: v.city } : {}),
      ...(v.category && (v.type === 'LICENSE_REQUESTS' || v.type === 'ISSUED_LICENSES') ? { category: v.category } : {}),
    });
    setStep(1);
  });
  const categoryApplies = form.values.type === 'LICENSE_REQUESTS' || form.values.type === 'ISSUED_LICENSES';

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <Stepper steps={[t('reports.criteria'), t('reports.preview')]} current={step} onBack={() => setStep(0)} />
      </Card>
      {step === 0 || !params ? (
        <Card title={t('reports.criteria')}>
          <form className="flex flex-col gap-4" onSubmit={next} noValidate>
            <div className="grid grid-cols-3 gap-4">
              <SelectField label={t('reports.type')} value={form.values.type} onChange={(v) => form.setValue('type', v as ReportType)} error={form.errors.type} options={REPORT_TYPES.map((r) => ({ value: r, label: t(`enums.reportType.${r}`) }))} required />
              <DateField label={t('common.fromDate')} value={form.values.from} onChange={(v) => form.setValue('from', v)} onBlur={() => form.blur('from')} error={form.errors.from} required />
              <DateField label={t('common.toDate')} value={form.values.to} onChange={(v) => form.setValue('to', v)} onBlur={() => form.blur('to')} error={form.errors.to} required />
              <SelectField label={t('common.city')} value={form.values.city} onChange={(v) => form.setValue('city', v as City)} placeholder={t('reports.allCities')} options={CITIES.map((c) => ({ value: c, label: c }))} disabled={form.values.type === 'EXAM_RESULTS'} />
              <SelectField label={t('common.category')} value={categoryApplies ? form.values.category : ''} onChange={(v) => form.setValue('category', v as LicenseCategory)} placeholder={t('reports.allCategories')} options={LICENSE_CATEGORIES.map((c) => ({ value: c, label: t(`enums.category.${c}`) }))} disabled={!categoryApplies} />
            </div>
            <Button type="submit" className="self-start">
              {t('reports.run')}
            </Button>
          </form>
        </Card>
      ) : (
        <Preview params={params} onBack={() => setStep(0)} />
      )}
    </div>
  );
}
