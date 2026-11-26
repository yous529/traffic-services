import type { Repositories } from './repositories';
import { createMockRepositories } from './mock';
import { createHttpRepositories } from './http';

/**
 * The one place that decides which data layer the app uses:
 * - `VITE_DATA_SOURCE=mock` (default): in-memory mock with simulated latency;
 * - `VITE_DATA_SOURCE=http`: the REST API at `VITE_API_URL` (default http://localhost:4000;
 *   empty = same origin, as in the deployed build served by the API under /admin/).
 */
export function createRepositories(): Repositories {
  const source = import.meta.env.VITE_DATA_SOURCE ?? 'mock';
  switch (source) {
    case 'http':
      return createHttpRepositories(import.meta.env.VITE_API_URL ?? 'http://localhost:4000');
    case 'mock':
    default:
      return createMockRepositories();
  }
}

export const dataSource = (import.meta.env.VITE_DATA_SOURCE ?? 'mock') as 'mock' | 'http';

export { useRepositories } from './context';
