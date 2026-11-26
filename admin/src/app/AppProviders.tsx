import type { ReactNode } from 'react';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { RepositoriesProvider } from '../data/RepositoriesProvider';
import type { Repositories } from '../data/repositories';
import { ToastProvider } from '../components/ui/Toast';

export function AppProviders({ repositories, queryClient, children }: { repositories: Repositories; queryClient: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <RepositoriesProvider value={repositories}>
        <ToastProvider>{children}</ToastProvider>
      </RepositoriesProvider>
    </QueryClientProvider>
  );
}
