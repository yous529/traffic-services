import type { ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import { TONE_CLASSES } from './tones';
import type { Tone } from '../../domain/status';
import { Button } from './Button';

export function Card({ title, actions, children, className, padded = true }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={cx('rounded-card border border-border bg-surface', padded && 'p-6', className)}>
      {(title || actions) && (
        <header className={cx('mb-4 flex items-center justify-between gap-4', !padded && 'px-6 pt-6')}>
          {title && <h2 className="text-lg font-semibold text-text">{title}</h2>}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/** Label/value pairs in drawers. */
export function DefinitionList({ items, columns = 2 }: { items: { label: string; value: ReactNode }[]; columns?: 2 | 3 }) {
  return (
    <dl className={cx('grid gap-x-6 gap-y-4', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1">
          <dt className="text-sm text-textMuted">{item.label}</dt>
          <dd className="text-base font-medium text-text">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function KpiCard({ label, value, hint, icon, tone = 'primary' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone }) {
  return (
    <div className="flex items-start gap-4 rounded-card border border-border bg-surface p-4">
      {icon && <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-card text-text', TONE_CLASSES[tone].fill)}>{icon}</span>}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-sm text-textMuted">{label}</span>
        <span className="text-xl font-bold text-text">{value}</span>
        {hint && <span className="text-xs text-textMuted">{hint}</span>}
      </div>
    </div>
  );
}

export function Alert({ tone, children, icon, action }: { tone: Tone; children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'} className={cx('flex items-center gap-3 rounded-field border px-4 py-3 text-sm text-text', TONE_CLASSES[tone].fill)}>
      {icon}
      <div className="flex-1">{children}</div>
      {action}
    </div>
  );
}

/** Page-level actions row. The page title itself is the <h1> in the top bar (spec 3.1). */
export function PageHeader({ actions }: { actions?: ReactNode }) {
  if (!actions) return null;
  return <div className="mb-6 flex items-center justify-end gap-2">{actions}</div>;
}

/* ---------------- Stepper ---------------- */

/** Wizard header: progress line, step number and back button (spec §0.5). */
export function Stepper({ steps, current, onBack }: { steps: string[]; current: number; onBack?: () => void }) {
  const progress = steps.length > 1 ? current / (steps.length - 1) : 1;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm text-textMuted">{t('common.steps', { current: current + 1, total: steps.length })}</span>
        {onBack && current > 0 && (
          <Button variant="text" size="sm" onClick={onBack}>
            {t('common.back')}
          </Button>
        )}
      </div>
      <div className="relative h-2 w-full rounded-pill bg-border" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={current + 1}>
        <div className="absolute inset-y-0 start-0 rounded-pill bg-primary transition-all" style={{ width: `${progress * 100}%` }} />
      </div>
      <ol className="flex justify-between gap-2">
        {steps.map((label, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'upcoming';
          return (
            <li key={label} aria-current={state === 'current' ? 'step' : undefined} className="flex items-center gap-2">
              <span
                className={cx(
                  'flex h-8 w-8 items-center justify-center rounded-pill text-sm font-bold',
                  state === 'done' && 'bg-primary text-surface',
                  state === 'current' && 'border-2 border-primary bg-surface text-primary',
                  state === 'upcoming' && 'border border-border bg-surface text-textMuted',
                )}
              >
                {state === 'done' ? <Check size={16} aria-label={t('common.stepDone')} /> : i + 1}
              </span>
              <span className={cx('text-sm', state === 'upcoming' ? 'text-textMuted' : 'font-medium text-text')}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ---------------- Timeline ---------------- */

export type TimelineState = 'done' | 'current' | 'upcoming' | 'failed';

export interface TimelineItem {
  id: string;
  title: string;
  state: TimelineState;
  meta?: ReactNode;
}

const STATE_LABEL: Record<TimelineState, Parameters<typeof t>[0]> = {
  done: 'common.stepDone',
  current: 'common.stepCurrent',
  upcoming: 'common.stepUpcoming',
  failed: 'enums.requestStatus.REJECTED',
};

/** Vertical RTL timeline: the rail runs along the start (right) edge. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((item, i) => (
        <li key={item.id} className="relative flex gap-3 pb-6 last:pb-0">
          {i < items.length - 1 && (
            <span aria-hidden className={cx('absolute start-3 top-8 bottom-0 w-px', item.state === 'done' ? 'bg-primary' : 'bg-border')} />
          )}
          <span
            className={cx(
              'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-pill',
              item.state === 'done' && 'bg-primary text-surface',
              item.state === 'current' && 'border-4 border-primary bg-surface',
              item.state === 'upcoming' && 'border-2 border-border bg-surface',
              item.state === 'failed' && 'bg-danger text-surface',
            )}
          >
            {item.state === 'done' && <Check size={14} aria-hidden />}
            {item.state === 'failed' && <X size={14} aria-hidden />}
          </span>
          <div className="flex flex-col gap-1">
            <span className={cx('text-base', item.state === 'upcoming' ? 'text-textMuted' : 'font-semibold text-text')}>
              {item.title}
              <span className="sr-only"> — {t(STATE_LABEL[item.state])}</span>
            </span>
            {item.meta && <span className="text-sm text-textMuted">{item.meta}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ---------------- Tabs ---------------- */

export function Tabs<V extends string>({ tabs, value, onChange, label }: { tabs: { value: V; label: string; count?: number }[]; value: V; onChange: (v: V) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 flex gap-1 border-b border-border">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          role="tab"
          type="button"
          aria-selected={tab.value === value}
          onClick={() => onChange(tab.value)}
          className={cx(
            '-mb-px flex h-controlHeight items-center gap-2 border-b-2 px-4 text-base font-medium',
            tab.value === value ? 'border-primary text-primary' : 'border-transparent text-textMuted hover:text-text',
          )}
        >
          {tab.label}
          {tab.count !== undefined && <span className="rounded-pill bg-bg px-2 text-xs text-text">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}
