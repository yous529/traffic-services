import { t } from '../../i18n';
import { daysBetween, formatDate, formatDateTime, formatTime, fullName, todayIso } from '../../lib/format';
import { errorMessage, useInvalidateAll } from '../../lib/queries';
import { useForm } from '../../lib/useForm';
import { useRepositories } from '../../data';
import type { CriminalResult } from '../../domain/enums';
import { validityDays } from './hooks';
import type { ExamBooking, LicenseRequest, RequestDocument, Settings } from '../../domain/models';
import { REQUEST_PATHS } from '../../domain/status';
import { Card, DefinitionList, Timeline, type TimelineItem } from '../../components/ui/layout';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ZoomableImage } from '../../components/ui/overlays';
import { RadioGroup, TextArea } from '../../components/ui/fields';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toast-context';

export function ValidityBadge({ issueDate, days }: { issueDate: string; days: number }) {
  const remaining = days - daysBetween(issueDate, todayIso());
  if (remaining < 0) return <StatusBadge kind="validity" value="expired" suffix={t('common.expiredSince', { count: -remaining })} />;
  if (remaining <= 30) return <StatusBadge kind="validity" value="nearExpiry" suffix={t('common.daysRemaining', { count: remaining })} />;
  return <StatusBadge kind="validity" value="valid" suffix={t('common.daysRemaining', { count: remaining })} />;
}

export function CitizenSection({ request }: { request: LicenseRequest }) {
  const { citizen } = request;
  return (
    <Card title={t('licenses.sectionCitizen')}>
      <div className="flex gap-6">
        <ZoomableImage src={citizen.photoUrl} alt={fullName(citizen.name)} className="h-thumb w-thumb shrink-0" />
        <div className="flex-1">
          <DefinitionList
            columns={3}
            items={[
              { label: t('common.fullName'), value: fullName(citizen.name) },
              { label: t('licenses.passportName'), value: fullName(request.passportName) },
              { label: t('common.nationalId'), value: <span dir="ltr">{citizen.nationalId}</span> },
              { label: t('common.gender'), value: t(`enums.gender.${citizen.gender}`) },
              { label: t('common.birthDate'), value: formatDate(citizen.birthDate) },
              { label: t('common.city'), value: citizen.city },
              { label: t('common.phone'), value: <span dir="ltr">{citizen.phone}</span> },
              { label: t('licenses.contactPhone'), value: <span dir="ltr">{request.contactPhone}</span> },
              { label: t('common.category'), value: t(`enums.category.${request.category}`) },
              ...(request.renewedLicenseNo ? [{ label: t('licenses.renewedLicense'), value: <span dir="ltr">{request.renewedLicenseNo}</span> }] : []),
              ...(request.paperLicenseNumber ? [{ label: t('licenses.paperLicenseNumber'), value: <span dir="ltr">{request.paperLicenseNumber}</span> }] : []),
              { label: t('common.createdAt'), value: formatDateTime(request.createdAt) },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}

/** Thumbnails that enlarge on click, with issue date and remaining-validity badge. */
export function DocumentsViewer({ documents, settings }: { documents: RequestDocument[]; settings: Settings }) {
  const visible = documents.filter((d) => d.type !== 'CRIMINAL_RECORD_CERT');
  return (
    <Card title={t('licenses.sectionDocuments')}>
      <ul className="grid grid-cols-2 gap-4">
        {visible.map((doc) => {
          const days = validityDays(doc.type, settings);
          return (
            <li key={doc.type} className="flex gap-3 rounded-field border border-border p-3">
              <ZoomableImage src={doc.url} alt={t(`enums.fileType.${doc.type}`)} className="h-thumb w-thumb shrink-0" />
              <div className="flex flex-col gap-2">
                <span className="text-base font-semibold text-text">{t(`enums.fileType.${doc.type}`)}</span>
                {doc.issueDate ? (
                  <span className="text-sm text-textMuted">
                    {t('licenses.issueDate')}: {formatDate(doc.issueDate)}
                  </span>
                ) : (
                  <span className="text-sm text-textMuted">{t('licenses.noValidityRule')}</span>
                )}
                {doc.issueDate && days !== null && <ValidityBadge issueDate={doc.issueDate} days={days} />}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** Criminal-record review — rendered only for holders of `view_criminal_check`. */
export function CriminalSection({ request, settings }: { request: LicenseRequest; settings: Settings }) {
  const { licenseRequests } = useRepositories();
  const toast = useToast();
  const invalidate = useInvalidateAll();
  const cert = request.documents.find((d) => d.type === 'CRIMINAL_RECORD_CERT');
  const editable = request.status === 'UNDER_REVIEW';
  const form = useForm<{ result: CriminalResult | ''; note: string }>(
    { result: request.criminalReview?.result ?? '', note: request.criminalReview?.note ?? '' },
    {
      result: (v) => (v ? null : t('validation.required')),
      note: (v, all) => (all.result === 'HAS_RECORD' && !v.trim() ? t('validation.noteRequired') : null),
    },
  );
  const submit = form.handleSubmit(async (values) => {
    if (!values.result) return;
    try {
      await licenseRequests.saveCriminalReview(request.id, values.result, values.note);
      toast.success(t('licenses.reviewSaved'));
      await invalidate();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  });

  return (
    <Card title={t('licenses.sectionCriminal')}>
      <div className="flex flex-col gap-4">
        {cert && (
          <div className="flex gap-4">
            <ZoomableImage src={cert.url} alt={t('enums.fileType.CRIMINAL_RECORD_CERT')} className="h-thumb w-thumb shrink-0" />
            <DefinitionList
              items={[
                { label: t('licenses.certificateNumber'), value: <span dir="ltr">{cert.certificateNumber ?? t('common.noValue')}</span> },
                { label: t('licenses.issueDate'), value: cert.issueDate ? formatDate(cert.issueDate) : t('common.noValue') },
                {
                  label: t('licenses.validity'),
                  value: cert.issueDate ? <ValidityBadge issueDate={cert.issueDate} days={settings.criminalCertValidityDays} /> : t('common.noValue'),
                },
              ]}
            />
          </div>
        )}
        {request.criminalReview && (
          <p className="text-sm text-textMuted">
            {t('licenses.reviewedBy', { name: request.criminalReview.reviewedBy, date: formatDateTime(request.criminalReview.reviewedAt) })}
          </p>
        )}
        {editable ? (
          <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
            <RadioGroup
              legend={t('licenses.criminalDecision')}
              name={`criminal-${request.id}`}
              value={form.values.result}
              onChange={(v) => form.setValue('result', v)}
              error={form.errors.result}
              options={[
                { value: 'CLEAR', label: t('enums.criminalResult.CLEAR') },
                { value: 'HAS_RECORD', label: t('enums.criminalResult.HAS_RECORD') },
              ]}
            />
            <TextArea
              label={t('licenses.criminalNote')}
              value={form.values.note}
              onChange={(v) => form.setValue('note', v)}
              onBlur={() => form.blur('note')}
              error={form.errors.note}
              required={form.values.result === 'HAS_RECORD'}
              rows={3}
            />
            <Button type="submit" variant="secondary" loading={form.submitting} className="self-start">
              {t('licenses.saveReview')}
            </Button>
          </form>
        ) : (
          request.criminalReview && (
            <DefinitionList
              items={[
                { label: t('licenses.criminalDecision'), value: t(`enums.criminalResult.${request.criminalReview.result}`) },
                { label: t('licenses.criminalNote'), value: request.criminalReview.note ?? t('common.noValue') },
              ]}
            />
          )
        )}
      </div>
    </Card>
  );
}

const FAILURES = new Set(['REJECTED', 'EYE_EXAM_FAILED', 'DRIVING_EXAM_FAILED']);

function examLine(booking: ExamBooking | undefined) {
  if (!booking) return t('common.noValue');
  return (
    <span className="flex flex-wrap items-center gap-2">
      {`${formatDate(booking.date)} ${formatTime(booking.time)} — ${booking.center}`}
      {booking.result && <StatusBadge kind="examResult" value={booking.result} />}
    </span>
  );
}

export function HistorySection({ request }: { request: LicenseRequest }) {
  const path: readonly string[] = REQUEST_PATHS[request.type];
  const last = request.history.length - 1;
  const terminal = request.status === 'ISSUED' || request.status === 'ACTIVATED';
  const items: TimelineItem[] = request.history.map((entry, i) => ({
    id: `h-${i}`,
    title: t(`enums.requestStatus.${entry.status}`),
    state: FAILURES.has(entry.status) ? 'failed' : i === last && !terminal ? 'current' : 'done',
    meta: [formatDateTime(entry.at), entry.by || t('licenses.systemActor'), entry.note].filter(Boolean).join(' — '),
  }));
  const reached = Math.max(...request.history.map((h) => path.indexOf(h.status)));
  if (request.status !== 'REJECTED') {
    path.slice(reached + 1).forEach((status) =>
      items.push({ id: `u-${status}`, title: t(`enums.requestStatus.${status as 'ISSUED'}`), state: 'upcoming' }),
    );
  }
  return (
    <Card title={t('licenses.sectionHistory')}>
      <div className="flex flex-col gap-6">
        <Timeline items={items} />
        {request.type === 'NEW' && (
          <DefinitionList
            items={[
              { label: t('licenses.eyeExam'), value: examLine(request.eyeExam) },
              { label: t('licenses.drivingExam'), value: examLine(request.drivingExam) },
              ...(request.scheduledIssueDate ? [{ label: t('licenses.scheduledIssue'), value: formatDate(request.scheduledIssueDate) }] : []),
            ]}
          />
        )}
        {request.rejectionReason && (
          <p className="text-sm text-text">
            {t('licenses.rejectionReason')}: {request.rejectionReason}
          </p>
        )}
      </div>
    </Card>
  );
}

/** Paper licence image next to the entered data, for conversion requests. */
export function ConversionComparison({ request }: { request: LicenseRequest }) {
  const paper = request.documents.find((d) => d.type === 'PAPER_LICENSE');
  return (
    <Card title={t('licenses.sectionComparison')}>
      <div className="grid grid-cols-2 gap-6">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-textMuted">{t('licenses.paperImage')}</span>
          {paper && <ZoomableImage src={paper.url} alt={t('licenses.paperImage')} className="w-full" />}
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-textMuted">{t('licenses.dataEntered')}</span>
          <DefinitionList
            columns={2}
            items={[
              { label: t('licenses.passportName'), value: fullName(request.passportName) },
              { label: t('licenses.paperLicenseNumber'), value: <span dir="ltr">{request.paperLicenseNumber}</span> },
              { label: t('common.category'), value: t(`enums.category.${request.category}`) },
              { label: t('common.nationalId'), value: <span dir="ltr">{request.citizen.nationalId}</span> },
              { label: t('common.birthDate'), value: formatDate(request.citizen.birthDate) },
            ]}
          />
        </div>
      </div>
    </Card>
  );
}
