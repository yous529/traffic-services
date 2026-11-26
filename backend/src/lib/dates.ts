/**
 * Business dates. A "date" is `YYYY-MM-DD` in the business time zone
 * (Africa/Tripoli); DATE columns hold it as UTC midnight.
 */
let businessTz = 'Africa/Tripoli';
let offsetMs = 0;

export function configureDates(tz: string): void {
  businessTz = tz;
}

/** Single source of "now". Tests move it forward without touching the system clock. */
export const clock = {
  now: (): Date => new Date(Date.now() + offsetMs),
  advanceDays(days: number): void {
    offsetMs += days * 86_400_000;
  },
  reset(): void {
    offsetMs = 0;
  },
};

function parts(instant: Date, options: Intl.DateTimeFormatOptions): (t: string) => string {
  const list = new Intl.DateTimeFormat('en-US', { timeZone: businessTz, ...options }).formatToParts(instant);
  return (t) => list.find((p) => p.type === t)?.value ?? '';
}

export function isoOfInstant(instant: Date): string {
  const get = parts(instant, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export const todayIso = (): string => isoOfInstant(clock.now());

/** `YYYY-MM-DD` → Date at UTC midnight (the value Prisma uses for DATE columns). */
export const isoToDate = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/** DATE column value → `YYYY-MM-DD`. */
export const dateToIso = (d: Date): string => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = isoToDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return dateToIso(d);
}

export function addYears(iso: string, years: number): string {
  const d = isoToDate(iso);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return dateToIso(d);
}

/** Saturday-based week start, matching the admin calendar (Sat → Fri). */
export function weekStart(iso: string): string {
  const diff = (isoToDate(iso).getUTCDay() + 1) % 7;
  return addDays(iso, -diff);
}

export function ageOn(birthIso: string, onIso: string): number {
  const [by, bm, bd] = birthIso.split('-').map(Number) as [number, number, number];
  const [oy, om, od] = onIso.split('-').map(Number) as [number, number, number];
  let age = oy - by;
  if (om < bm || (om === bm && od < bd)) age -= 1;
  return age;
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((isoToDate(toIso).getTime() - isoToDate(fromIso).getTime()) / 86_400_000);
}

function tzOffsetMs(instant: Date): number {
  const get = parts(instant, {
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const n = (t: string) => Number(get(t));
  const asUtc = Date.UTC(n('year'), n('month') - 1, n('day'), n('hour'), n('minute'), n('second'));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The instant a business day starts (00:00 in the business time zone). */
export function businessDayStart(iso: string): Date {
  const guess = isoToDate(iso);
  return new Date(guess.getTime() - tzOffsetMs(guess));
}

/** Half-open instant range [start of `fromIso`, start of the day after `toIso`). */
export function businessRange(fromIso: string, toIso: string): { gte: Date; lt: Date } {
  return { gte: businessDayStart(fromIso), lt: businessDayStart(addDays(toIso, 1)) };
}

/** Combines a business date and `HH:mm` into an ISO instant (exam date-times for the apps). */
export function combineDateTime(iso: string, time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return new Date(businessDayStart(iso).getTime() + (h * 60 + m) * 60_000).toISOString();
}

export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && dateToIso(isoToDate(s)) === s;
