import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, WifiOff } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import { isNetworkError } from '../../data/errors';
import { Button } from './Button';

/* ---------------- Skeletons (grey loading structure) ---------------- */

export function SkeletonBlock({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-field bg-border', className)} />;
}

export function LoadingRegion({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label ?? t('common.loading')}</span>
      {children}
    </div>
  );
}

export function TableSkeleton({ rows = 8, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <LoadingRegion>
      <div className="flex flex-col gap-3 p-4" data-testid="table-skeleton">
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }, (_, c) => (
              <SkeletonBlock key={c} className="h-6" />
            ))}
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function PanelSkeleton({ lines = 6 }: { lines?: number }) {
  return (
    <LoadingRegion>
      <div className="flex flex-col gap-4">
        <SkeletonBlock className="h-8 w-full" />
        {Array.from({ length: lines }, (_, i) => (
          <SkeletonBlock key={i} className="h-6" />
        ))}
      </div>
    </LoadingRegion>
  );
}

/* ---------------- Empty / error / offline ---------------- */

function StateShell({ icon, title, body, action, tone }: { icon: ReactNode; title: string; body: string; action?: ReactNode; tone: 'muted' | 'danger' | 'warning' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span
        className={cx(
          'flex h-12 w-12 items-center justify-center rounded-pill',
          tone === 'muted' && 'bg-bg text-textMuted',
          tone === 'danger' && 'bg-danger/14 text-danger',
          tone === 'warning' && 'bg-warning/14 text-text',
        )}
      >
        {icon}
      </span>
      <h3 className="text-lg font-semibold text-text">{title}</h3>
      <p className="max-w-modalWidth text-sm text-textMuted">{body}</p>
      {action}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title?: string; body?: string; action?: ReactNode }) {
  return <StateShell tone="muted" icon={<Inbox size={24} aria-hidden />} title={title ?? t('system.emptyTitle')} body={body ?? t('system.emptyBody')} action={action} />;
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="alert">
      <StateShell
        tone="danger"
        icon={<AlertTriangle size={24} aria-hidden />}
        title={t('system.errorTitle')}
        body={t('system.errorBody')}
        action={onRetry && <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
      />
    </div>
  );
}

export function OfflineState({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="alert">
      <StateShell
        tone="warning"
        icon={<WifiOff size={24} aria-hidden />}
        title={t('system.offlineTitle')}
        body={t('system.offlineBody')}
        action={onRetry && <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>}
      />
    </div>
  );
}

export function FailureState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return isNetworkError(error) ? <OfflineState onRetry={onRetry} /> : <ErrorState onRetry={onRetry} />;
}

/** The subset of a TanStack query result the state components need. */
export interface QueryLike<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  isFetching?: boolean;
}

/**
 * Renders the four mandatory data states (spec §0.9-1): loading → skeleton,
 * error → offline/error with retry, empty → EmptyState, otherwise children.
 */
export function QueryState<T>({
  query,
  skeleton,
  isEmpty,
  empty,
  children,
}: {
  query: QueryLike<T>;
  skeleton: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) return <>{skeleton}</>;
  if (query.isError || query.data === undefined) return <FailureState error={query.error} onRetry={() => void query.refetch()} />;
  if (isEmpty?.(query.data)) return <>{empty ?? <EmptyState />}</>;
  return <>{children(query.data)}</>;
}
