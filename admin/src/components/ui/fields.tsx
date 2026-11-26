import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { CalendarDays, Eye, EyeOff } from 'lucide-react';
import { cx } from '../../lib/cx';
import { controlClass } from './controlClass';
import { t } from '../../i18n';
import { formatDate, parseDisplayDate } from '../../lib/format';

interface FieldShellProps {
  id: string;
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  required?: boolean | undefined;
  children: ReactNode;
}

/** Label + control + error text under the field (spec §0.5). */
export function FieldShell({ id, label, error, hint, required, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
        {required && <span aria-hidden className="ms-1 text-danger">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-textMuted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type BaseInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
  /** Left-to-right content (phones, IDs, numbers) inside the RTL layout. */
  ltr?: boolean;
};

function describedBy(id: string, error?: string, hint?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function TextField({ label, value, onChange, error, hint, ltr, required, id: idProp, className, ...rest }: BaseInputProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-required={required}
        aria-describedby={describedBy(id, error, hint)}
        dir={ltr ? 'ltr' : undefined}
        className={cx(controlClass(Boolean(error)), ltr && 'text-right', className)}
        {...rest}
      />
    </FieldShell>
  );
}

export function NumberField(props: BaseInputProps) {
  return <TextField inputMode="decimal" ltr autoComplete="off" {...props} />;
}

export function PasswordField({ label, value, onChange, error, hint, required, ...rest }: BaseInputProps) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-required={required}
          aria-describedby={describedBy(id, error, hint)}
          dir="ltr"
          className={cx(controlClass(Boolean(error)), 'text-right pe-12')}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('common.hidePassword') : t('common.showPassword')}
          aria-pressed={visible}
          className="absolute inset-y-0 end-auto start-0 flex w-controlHeight items-center justify-center text-textMuted hover:text-text"
        >
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
    </FieldShell>
  );
}

/**
 * Date input that always shows `dd/mm/yyyy` (spec §0.3), with a native calendar
 * opened from the side button. The value is the display string.
 */
export function DateField({ label, value, onChange, error, hint, required, onBlur, ...rest }: BaseInputProps) {
  const id = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const iso = parseDisplayDate(value) ?? '';
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        <input
          id={id}
          value={value}
          placeholder={t('common.datePlaceholder')}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          inputMode="numeric"
          aria-invalid={Boolean(error)}
          aria-required={required}
          aria-describedby={describedBy(id, error, hint)}
          className={cx(controlClass(Boolean(error)), 'ps-12')}
          {...rest}
        />
        <button
          type="button"
          aria-label={t('common.pickDate')}
          onClick={() => pickerRef.current?.showPicker?.()}
          className="absolute inset-y-0 start-0 flex w-controlHeight items-center justify-center text-textMuted hover:text-text"
        >
          <CalendarDays size={18} aria-hidden />
        </button>
        <input
          ref={pickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden
          value={iso}
          onChange={(e) => e.target.value && onChange(formatDate(e.target.value))}
          className="pointer-events-none absolute bottom-0 start-0 h-0 w-0 opacity-0"
        />
      </div>
    </FieldShell>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  error?: string | undefined;
  hint?: string | undefined;
  hideLabel?: boolean;
};

export function SelectField({ label, value, onChange, options, placeholder, error, hint, required, hideLabel, ...rest }: SelectProps) {
  const id = useId();
  const select = (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={Boolean(error)}
      aria-required={required}
      aria-label={hideLabel ? label : undefined}
      aria-describedby={describedBy(id, error, hint)}
      className={controlClass(Boolean(error))}
      {...rest}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
  if (hideLabel) return select;
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      {select}
    </FieldShell>
  );
}

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  hint?: string | undefined;
};

export function TextArea({ label, value, onChange, error, hint, required, rows = 4, ...rest }: TextAreaProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} required={required}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
        aria-required={required}
        aria-describedby={describedBy(id, error, hint)}
        className={cx(controlClass(Boolean(error)), 'h-auto py-2')}
        {...rest}
      />
    </FieldShell>
  );
}

export interface RadioOption<V extends string> {
  value: V;
  label: string;
  description?: string;
}

export function RadioGroup<V extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  error,
  columns = 2,
}: {
  legend: string;
  name: string;
  value: V | '';
  onChange: (value: V) => void;
  options: RadioOption<V>[];
  error?: string | undefined;
  columns?: 2 | 3;
}) {
  const id = useId();
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1 text-sm font-medium text-text">{legend}</legend>
      <div className={cx('grid gap-2', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {options.map((o) => (
          <label
            key={o.value}
            className={cx(
              'flex min-h-controlHeight cursor-pointer items-center gap-2 rounded-field border px-3 py-2 text-base',
              value === o.value ? 'border-primary bg-primary/14' : 'border-border bg-surface',
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="accent-primary"
            />
            <span className="flex flex-col">
              <span className="font-medium">{o.label}</span>
              {o.description && <span className="text-xs text-textMuted">{o.description}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** On/off switch (permission matrix). */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex h-controlHeight w-controlHeight items-center justify-center disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className={cx('flex h-6 w-8 items-center rounded-pill p-1 transition-colors', checked ? 'bg-primary' : 'bg-border')}>
        <span className={cx('h-4 w-4 rounded-pill bg-surface transition-transform', checked ? '-translate-x-2' : 'translate-x-0')} />
      </span>
    </button>
  );
}
