import { useEffect, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cx } from '../../lib/cx';
import { t } from '../../i18n';
import type { Page } from '../../domain/models';
import type { ListState } from './useListState';
import { Button } from './Button';
import { EmptyState, FailureState, TableSkeleton, type QueryLike } from './states';
import { controlClass } from './controlClass';
import { DateField } from './fields';
import { formatDate, parseDisplayDate } from '../../lib/format';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  className?: string;
}

export function TableToolbar({ list, searchPlaceholder, children }: { list: ListState; searchPlaceholder: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-border p-4">
      <div className="relative w-full max-w-popoverWidth">
        <Search size={18} aria-hidden className="pointer-events-none absolute inset-y-0 start-3 my-auto text-textMuted" />
        <input
          type="search"
          value={list.searchInput}
          onChange={(e) => list.setSearchInput(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className={cx(controlClass(false), 'ps-12')}
        />
      </div>
      {children}
      {list.isFiltered && (
        <Button variant="text" onClick={list.clear}>
          {t('common.clearFilters')}
        </Button>
      )}
    </div>
  );
}

/**
 * Server-paginated table with sorting, row click (opens a drawer) and the
 * loading / empty / error / offline states built in (spec §3.1).
 */
export function DataTable<T>({
  columns,
  query,
  list,
  rowKey,
  onRowClick,
  rowLabel,
  caption,
}: {
  columns: Column<T>[];
  query: QueryLike<Page<T>>;
  list?: ListState;
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  rowLabel?: (row: T) => string;
  caption: string;
}) {
  const data = query.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  let body: ReactNode;
  if (query.isPending) body = <TableSkeleton columns={Math.min(columns.length, 6)} />;
  else if (query.isError || !data) body = <FailureState error={query.error} onRetry={() => void query.refetch()} />;
  else if (data.items.length === 0)
    body = <EmptyState body={list?.isFiltered ? t('system.emptyFiltered') : t('system.emptyBody')} action={list?.isFiltered ? <Button variant="secondary" onClick={list.clear}>{t('common.clearFilters')}</Button> : undefined} />;

  return (
    <div className="flex flex-col">
      {body ?? (
        <div className={cx('overflow-x-auto', query.isFetching && 'opacity-50')} aria-busy={query.isFetching ?? false}>
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="border-b border-border bg-bg">
                {columns.map((col) => {
                  const active = list?.sortBy === col.key;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      aria-sort={active ? (list?.sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                      className={cx('px-4 py-3 text-start font-semibold text-textMuted', col.className)}
                    >
                      {col.sortable && list ? (
                        <button
                          type="button"
                          onClick={() => list.toggleSort(col.key)}
                          aria-label={t('common.sortBy', { column: col.header })}
                          className="inline-flex items-center gap-1 hover:text-text"
                        >
                          {col.header}
                          {active ? list.sortDir === 'asc' ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden /> : <ArrowUpDown size={14} aria-hidden />}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                  aria-label={onRowClick && rowLabel ? `${t('common.openDetails')}: ${rowLabel(row)}` : undefined}
                  className={cx('border-b border-border last:border-b-0', onRowClick && 'cursor-pointer hover:bg-primary/14 focus-visible:bg-primary/14 focus-visible:outline-none')}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={cx('px-4 py-3 text-text', col.className)}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.total > 0 && list && (
        <nav aria-label={t('common.page', { page: list.page, pages })} className="flex items-center justify-between gap-4 border-t border-border px-4 py-3">
          <span className="text-sm text-textMuted">{t('common.totalRecords', { count: data.total })}</span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" icon={<ChevronRight size={16} aria-hidden />} disabled={list.page <= 1} onClick={() => list.setPage(list.page - 1)}>
              {t('common.previous')}
            </Button>
            <span className="text-sm text-text">{t('common.page', { page: list.page, pages })}</span>
            <Button variant="secondary" size="sm" disabled={list.page >= pages} onClick={() => list.setPage(list.page + 1)}>
              {t('common.next')}
              <ChevronLeft size={16} aria-hidden />
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}

/** Date filter bound to an ISO filter value; shows the format error after the field is left. */
export function DateFilter({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const [text, setText] = useState(value ? formatDate(value) : '');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!value) setText((current) => (parseDisplayDate(current) ? '' : current));
  }, [value]);
  const invalid = text !== '' && !parseDisplayDate(text);
  return (
    <DateField
      label={label}
      value={text}
      onChange={(next) => {
        setText(next);
        const iso = parseDisplayDate(next);
        if (iso) onChange(iso);
        else if (next === '') onChange('');
      }}
      onBlur={() => setTouched(true)}
      error={touched && invalid ? t('validation.date') : undefined}
    />
  );
}
