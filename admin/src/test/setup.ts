import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { mockConfig } from '../data/mock/config';
import { clock } from '../lib/clock';

// Recharts' ResponsiveContainer needs ResizeObserver, which jsdom lacks.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

beforeEach(() => {
  mockConfig.minDelayMs = 0;
  mockConfig.maxDelayMs = 0;
  mockConfig.mode = 'normal';
  clock.reset();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => cleanup());
