import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { Permission } from './domain/enums';
import { t } from './i18n';
import { EmptyState, PanelSkeleton } from './components/ui/states';
import { Button } from './components/ui/Button';
import { LoginPage } from './features/auth/LoginPage';
import { useSession } from './features/auth/session';
import { RequireAuth, RequirePermission } from './features/auth/guards';
import { AppLayout } from './features/shell/AppLayout';
import { firstAllowedPath } from './features/shell/navigation';

const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const AccountsPage = lazy(() => import('./features/accounts/AccountsPage'));
const LicensesPage = lazy(() => import('./features/licenses/LicensesPage'));
const ExamsPage = lazy(() => import('./features/exams/ExamsPage'));
const IssuancePage = lazy(() => import('./features/issuance/IssuancePage'));
const ViolationsPage = lazy(() => import('./features/violations/ViolationsPage'));
const IncidentsPage = lazy(() => import('./features/incidents/IncidentsPage'));
const LawsPage = lazy(() => import('./features/laws/LawsPage'));
const UsersPage = lazy(() => import('./features/users/UsersPage'));
const ReportsPage = lazy(() => import('./features/reports/ReportsPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));

function NotFound() {
  const session = useSession();
  const navigate = useNavigate();
  return (
    <EmptyState
      title={t('system.notFoundTitle')}
      body={t('system.notFoundBody')}
      action={
        <Button variant="secondary" onClick={() => navigate(firstAllowedPath(session.data?.permissions ?? []), { replace: true })}>
          {t('system.goHome')}
        </Button>
      }
    />
  );
}

function Guard({ permission, children }: { permission: Permission; children: ReactNode }) {
  return (
    <RequirePermission permission={permission} fallback={<NotFound />}>
      {children}
    </RequirePermission>
  );
}

function HomeRedirect() {
  const session = useSession();
  return <Navigate to={firstAllowedPath(session.data?.permissions ?? [])} replace />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth>{(session) => <AppLayout session={session} />}</RequireAuth>}>
          <Route index element={<HomeRedirect />} />
          <Route path="dashboard" element={<Guard permission="view_dashboard"><DashboardPage /></Guard>} />
          <Route path="accounts" element={<Guard permission="manage_accounts"><AccountsPage /></Guard>} />
          <Route path="licenses" element={<Guard permission="manage_license_requests"><LicensesPage /></Guard>} />
          <Route path="exams" element={<Guard permission="manage_exams"><ExamsPage /></Guard>} />
          <Route path="issuance" element={<Guard permission="manage_issuance"><IssuancePage /></Guard>} />
          <Route path="violations" element={<Guard permission="view_violations"><ViolationsPage /></Guard>} />
          <Route path="incidents" element={<Guard permission="manage_incidents"><IncidentsPage /></Guard>} />
          <Route path="laws" element={<Guard permission="manage_laws"><LawsPage /></Guard>} />
          <Route path="users" element={<Guard permission="manage_users"><UsersPage /></Guard>} />
          <Route path="reports" element={<Guard permission="view_reports"><ReportsPage /></Guard>} />
          <Route path="settings" element={<Guard permission="manage_settings"><SettingsPage /></Guard>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
