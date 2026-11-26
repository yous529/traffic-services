import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { formatDateTime } from '../../lib/format';
import { useRepositories } from '../../data';
import { Button } from '../../components/ui/Button';
import { CountBadge } from '../../components/ui/StatusBadge';
import { EmptyState, FailureState, PanelSkeleton } from '../../components/ui/states';

export function NotificationsMenu() {
  const { notifications } = useRepositories();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const list = useQuery({ queryKey: ['notifications'], queryFn: () => notifications.list() });
  const unread = list.data?.filter((n) => !n.read).length ?? 0;

  const markRead = useMutation({ mutationFn: (id: string) => notifications.markRead(id), onSettled: () => client.invalidateQueries({ queryKey: ['notifications'] }) });
  const markAll = useMutation({ mutationFn: () => notifications.markAllRead(), onSettled: () => client.invalidateQueries({ queryKey: ['notifications'] }) });

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-label={t('topbar.notificationsCount', { count: unread })}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative flex h-controlHeight w-controlHeight items-center justify-center rounded-field text-text hover:bg-primary/14"
      >
        <Bell size={22} aria-hidden />
        <span className="absolute -top-1 end-0">
          <CountBadge count={unread} label={t('topbar.notificationsCount', { count: unread })} />
        </span>
      </button>
      {open && (
        <div className="absolute end-0 top-full z-40 mt-2 w-popoverWidth rounded-card border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-base font-semibold text-text">{t('topbar.notifications')}</h2>
            {unread > 0 && (
              <Button variant="text" size="sm" loading={markAll.isPending} onClick={() => markAll.mutate()}>
                {t('topbar.markAllRead')}
              </Button>
            )}
          </div>
          <div className="max-h-previewMaxHeight overflow-y-auto">
            {list.isPending ? (
              <div className="p-4">
                <PanelSkeleton lines={3} />
              </div>
            ) : list.isError ? (
              <FailureState error={list.error} onRetry={() => void list.refetch()} />
            ) : list.data.length === 0 ? (
              <EmptyState title={t('topbar.noNotifications')} body="" />
            ) : (
              <ul>
                {list.data.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read) markRead.mutate(n.id);
                        setOpen(false);
                        navigate(n.link);
                      }}
                      className={cx('flex w-full flex-col gap-1 border-b border-border px-4 py-3 text-start hover:bg-primary/14', !n.read && 'bg-accent/14')}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold text-text">
                        {!n.read && <span className="h-dot w-dot rounded-pill bg-accent" aria-label={t('topbar.unread')} />}
                        {n.title}
                      </span>
                      <span className="text-sm text-text">{n.body}</span>
                      <span className="text-xs text-textMuted">{formatDateTime(n.at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
