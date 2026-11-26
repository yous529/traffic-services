import { useId, useRef } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, Upload, XCircle } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import { Button } from './Button';

export type UploadState =
  | { status: 'empty' }
  | { status: 'uploading'; progress: number; fileName: string }
  | { status: 'uploaded'; fileName: string; previewUrl: string }
  | { status: 'rejected'; fileName: string; reason: string }
  | { status: 'failed'; fileName: string };

/**
 * File upload card with the five states of spec §0.5:
 * empty, uploading (with %), uploaded (with preview), rejected (with reason), failed (with retry).
 */
export function FileUpload({
  label,
  state,
  accept = 'image/*,application/pdf',
  onSelect,
  onRetry,
}: {
  label: string;
  state: UploadState;
  accept?: string;
  onSelect: (file: File) => void;
  onRetry?: () => void;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const open = () => inputRef.current?.click();

  const tone =
    state.status === 'uploaded' ? 'border-success' : state.status === 'rejected' || state.status === 'failed' ? 'border-danger' : 'border-border';

  return (
    <div className={cx('flex flex-col gap-3 rounded-card border-2 border-dashed bg-surface p-4', tone)} data-state={state.status}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-base font-semibold text-text">
          {label}
        </label>
        {state.status === 'uploaded' && (
          <span className="flex items-center gap-1 text-sm text-text">
            <CheckCircle2 size={16} className="text-success" aria-hidden />
            {t('upload.uploaded')}
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelect(file);
          e.target.value = '';
        }}
      />

      {state.status === 'empty' && (
        <button type="button" onClick={open} className="flex min-h-controlHeight flex-col items-center gap-2 rounded-field bg-bg py-6 text-textMuted hover:text-text">
          <Upload size={24} aria-hidden />
          <span className="text-sm">{t('upload.empty')}</span>
        </button>
      )}

      {state.status === 'uploading' && (
        <div className="flex flex-col gap-2" role="status" aria-live="polite">
          <span className="text-sm text-text">{state.fileName}</span>
          <div className="h-2 w-full rounded-pill bg-border" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.progress}>
            <div className="h-2 rounded-pill bg-primary transition-all" style={{ width: `${state.progress}%` }} />
          </div>
          <span className="text-xs text-textMuted">{t('upload.uploading', { percent: state.progress })}</span>
        </div>
      )}

      {state.status === 'uploaded' && (
        <div className="flex items-center gap-3">
          <img src={state.previewUrl} alt={t('upload.preview')} className="h-thumb w-thumb rounded-field border border-border object-cover" />
          <div className="flex flex-1 flex-col gap-1">
            <span className="text-sm text-text">{state.fileName}</span>
            <Button variant="text" size="sm" onClick={open} className="self-start">
              {t('upload.replace')}
            </Button>
          </div>
        </div>
      )}

      {state.status === 'rejected' && (
        <div className="flex flex-col gap-2" role="alert">
          <span className="flex items-center gap-2 text-sm font-semibold text-danger">
            <XCircle size={16} aria-hidden />
            {t('upload.rejected')}
          </span>
          <span className="text-sm text-text">{state.reason}</span>
          <Button variant="secondary" size="sm" onClick={open} className="self-start">
            {t('upload.choose')}
          </Button>
        </div>
      )}

      {state.status === 'failed' && (
        <div className="flex flex-col gap-2" role="alert">
          <span className="flex items-center gap-2 text-sm font-semibold text-danger">
            <AlertTriangle size={16} aria-hidden />
            {t('upload.failed')}
          </span>
          <span className="text-sm text-textMuted">{state.fileName}</span>
          <Button variant="secondary" size="sm" icon={<RefreshCw size={16} aria-hidden />} onClick={onRetry ?? open} className="self-start">
            {t('common.retry')}
          </Button>
        </div>
      )}
    </div>
  );
}
