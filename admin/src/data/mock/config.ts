import { ApiError, NetworkError } from '../errors';

export type MockMode = 'normal' | 'fail' | 'offline';

const STORAGE_KEY = 'traffic-admin.mock-mode';

function readStoredMode(): MockMode {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'fail' || value === 'offline' ? value : 'normal';
  } catch {
    return 'normal';
  }
}

/** Mutable mock settings. Tests set delays to 0; the dev panel switches `mode`. */
export const mockConfig = {
  minDelayMs: 400,
  maxDelayMs: 1200,
  mode: readStoredMode(),
};

export function setMockMode(mode: MockMode): void {
  mockConfig.mode = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    /* storage unavailable — keep in memory only */
  }
}

/**
 * Wraps every mock call: random latency (400–1200 ms), forced failure/offline
 * modes, and a deep copy so callers can never mutate the in-memory database.
 */
export async function simulate<T>(operation: () => T): Promise<T> {
  const { minDelayMs, maxDelayMs } = mockConfig;
  const delay = minDelayMs + Math.random() * (maxDelayMs - minDelayMs);
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
  const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (mockConfig.mode === 'offline' || browserOffline) throw new NetworkError();
  if (mockConfig.mode === 'fail') throw new ApiError('SERVER');
  return structuredClone(operation());
}
