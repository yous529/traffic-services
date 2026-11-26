/**
 * Single source of "now" for UI and mock layer, so tests can move time forward
 * (e.g. to reach an exam date) without touching the system clock.
 */
let offsetMs = 0;

export const clock = {
  now(): Date {
    return new Date(Date.now() + offsetMs);
  },
  advanceDays(days: number): void {
    offsetMs += days * 86_400_000;
  },
  reset(): void {
    offsetMs = 0;
  },
};
