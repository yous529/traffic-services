import type { ReactNode } from 'react';
import type { Repositories } from './repositories';
import { RepositoriesContext } from './context';

export function RepositoriesProvider({ value, children }: { value: Repositories; children: ReactNode }) {
  return <RepositoriesContext.Provider value={value}>{children}</RepositoriesContext.Provider>;
}
