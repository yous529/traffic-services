import { useQuery } from '@tanstack/react-query';
import type { Permission } from '../../domain/enums';
import { useRepositories } from '../../data';

export const SESSION_KEY = ['session'] as const;

export function useSession() {
  const { auth } = useRepositories();
  return useQuery({ queryKey: SESSION_KEY, queryFn: () => auth.currentSession(), staleTime: Infinity });
}

export function usePermissions(): Set<Permission> {
  const { data } = useSession();
  return new Set(data?.permissions ?? []);
}

export function useCan(permission: Permission): boolean {
  return usePermissions().has(permission);
}
