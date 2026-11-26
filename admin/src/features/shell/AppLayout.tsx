import { Suspense, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { t } from '../../i18n';
import { cx } from '../../lib/cx';
import { dataSource, useRepositories } from '../../data';
import type { Session } from '../../domain/models';
import { CountBadge } from '../../components/ui/StatusBadge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/overlays';
import { PanelSkeleton } from '../../components/ui/states';
import { NAV_ITEMS } from './navigation';
import { GlobalSearch } from './GlobalSearch';
import { NotificationsMenu } from './NotificationsMenu';
import { DevPanel } from './DevPanel';

function Sidebar({ session }: { session: Session }) {
  const { reports } = useRepositories();
  const counts = useQuery({ queryKey: ['navCounts'], queryFn: () => reports.navCounts(), refetchInterval: 60_000 });
  const allowed = NAV_ITEMS.filter((item) => session.permissions.includes(item.permission));
  return (
    <aside className="fixed inset-y-0 start-0 z-30 flex w-sidebarWidth flex-col border-e border-border bg-surface">
      <div className="flex h-topbarHeight items-center gap-3 border-b border-border px-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-field bg-primary text-surface">
          <ShieldCheck size={20} aria-hidden />
        </span>
        <div className="flex flex-col">
          <span className="text-base font-bold text-text">{t('app.name')}</span>
          <span className="text-xs text-textMuted">{t('app.state')}</span>
        </div>
      </div>
      <nav aria-label={t('nav.label')} className="flex-1 overflow-y-auto p-3">
        <ul className="flex flex-col gap-1">
          {allowed.map((item) => {
            const count = item.count ? (counts.data?.[item.count] ?? 0) : 0;
            const Icon = item.icon;
            return (
              <li key={item.path}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    cx(
                      'flex min-h-controlHeight items-center gap-3 rounded-field px-3 text-base',
                      isActive ? 'bg-primary text-surface' : 'text-text hover:bg-primary/14',
                    )
                  }
                >
                  <Icon size={20} aria-hidden />
                  <span className="flex-1">{t(item.label)}</span>
                  <CountBadge count={count} label={t('nav.pendingCount', { count })} />
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}

function Topbar({ session }: { session: Session }) {
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { auth } = useRepositories();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const current = NAV_ITEMS.find((item) => location.pathname.startsWith(item.path));

  const logout = async () => {
    setLoggingOut(true);
    try {
      await auth.logout();
    } finally {
      client.clear();
      client.setQueryData(['session'], null);
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-20 flex h-topbarHeight items-center gap-4 border-b border-border bg-surface px-6">
      <h1 className="min-w-sidebarWidth text-xl font-bold text-text">{current ? t(current.label) : ''}</h1>
      <div className="flex flex-1 justify-center">
        <GlobalSearch permissions={session.permissions} />
      </div>
      <NotificationsMenu />
      <div className="flex flex-col items-end text-end">
        <span className="text-sm font-semibold text-text">{session.user.fullName}</span>
        <span className="text-xs text-textMuted">{t(`roles.${session.user.role}`)}</span>
      </div>
      <Button variant="text" size="sm" icon={<LogOut size={18} aria-hidden />} onClick={() => setConfirmLogout(true)}>
        {t('nav.logout')}
      </Button>
      <ConfirmDialog
        open={confirmLogout}
        title={t('nav.logoutConfirmTitle')}
        body={t('nav.logoutConfirmBody')}
        confirmLabel={t('nav.logout')}
        loading={loggingOut}
        onConfirm={() => void logout()}
        onClose={() => setConfirmLogout(false)}
      />
    </header>
  );
}

export function AppLayout({ session }: { session: Session }): ReactNode {
  return (
    <div className="min-h-screen min-w-minPageWidth bg-bg">
      <Sidebar session={session} />
      <div className="ms-sidebarWidth flex min-h-screen flex-col">
        <Topbar session={session} />
        <main className="flex-1 p-6">
          <Suspense fallback={<PanelSkeleton lines={10} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {import.meta.env.DEV && dataSource === 'mock' && <DevPanel />}
    </div>
  );
}
