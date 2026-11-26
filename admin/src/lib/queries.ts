import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { t } from '../i18n';
import { apiErrorCode, isNetworkError } from '../data/errors';

/** Every query except the session (which only changes on login, logout or a permission edit). */
export const notSession = { predicate: (query: { queryKey: readonly unknown[] }) => query.queryKey[0] !== 'session' };

/** After any mutation every visible list, count and KPI is refreshed. */
export function useInvalidateAll() {
  const client = useQueryClient();
  return useCallback(() => client.invalidateQueries(notSession), [client]);
}

/** User-facing message for a failed mutation. */
export function errorMessage(error: unknown): string {
  if (isNetworkError(error)) return t('system.offlineBody');
  if (apiErrorCode(error) === 'INVALID_CREDENTIALS') return t('auth.invalid');
  return t('system.actionFailed');
}
