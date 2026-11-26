import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Permission } from '../../domain/enums';
import type { Session } from '../../domain/models';
import { FailureState, PanelSkeleton } from '../../components/ui/states';
import { useCan, useSession } from './session';

/** Renders children only when the signed-in employee holds `permission` (spec 3.1). */
export function Can({ permission, children, fallback = null }: { permission: Permission; children: ReactNode; fallback?: ReactNode }) {
  return useCan(permission) ? <>{children}</> : <>{fallback}</>;
}

export function RequireAuth({ children }: { children: (session: Session) => ReactNode }) {
  const session = useSession();
  const location = useLocation();
  // A known session survives a failed background re-check (offline / server error):
  // only page data shows the failure, never the whole shell.
  if (session.data) return <>{children(session.data)}</>;
  if (session.isPending)
    return (
      <div className="p-12">
        <PanelSkeleton />
      </div>
    );
  if (session.isError) return <FailureState error={session.error} onRetry={() => void session.refetch()} />;
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
}

/** Route guard: pages the employee cannot use are treated as not found. */
export function RequirePermission({ permission, children, fallback }: { permission: Permission; children: ReactNode; fallback: ReactNode }) {
  return useCan(permission) ? <>{children}</> : <>{fallback}</>;
}
