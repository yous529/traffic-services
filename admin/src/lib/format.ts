import { t, type TKey } from '../i18n';
import { clock } from './clock';
import type { IsoDate, IsoDateTime, PersonName } from '../domain/models';

const pad = (n: number) => String(n).padStart(2, '0');

/** `150` → `150.000 د.ل` (Libyan dinar, three decimals, western digits). */
export function formatMoney(amount: number): string {
  return t('common.currency', { amount: amount.toFixed(3) });
}

/** ISO date or date-time → `25/11/2026`. */
export function formatDate(value: IsoDate | IsoDateTime): string {
  const d = parseIso(value);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** `HH:mm` (24h) → `10:30 ص`. */
export function formatTime(time24: string): string {
  const [hStr = '0', mStr = '0'] = time24.split(':');
  const h = Number(hStr);
  const suffix = h < 12 ? t('common.am') : t('common.pm');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(Number(mStr))} ${suffix}`;
}

export function formatDateTime(value: IsoDateTime): string {
  const d = new Date(value);
  return `${formatDate(value)} ${formatTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`)}`;
}

export function fullName(name: PersonName): string {
  return [name.first, name.father, name.grandfather, name.family].join(' ');
}

/** Parses `YYYY-MM-DD` as a *local* date (avoids the UTC shift of `new Date('2026-11-25')`). */
export function parseIso(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number) as [number, number, number];
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

export function toIsoDate(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(): IsoDate {
  return toIsoDate(clock.now());
}

export function addDays(iso: IsoDate, days: number): IsoDate {
  const d = parseIso(iso);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function addYears(iso: IsoDate, years: number): IsoDate {
  const d = parseIso(iso);
  d.setFullYear(d.getFullYear() + years);
  return toIsoDate(d);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  const ms = parseIso(to).getTime() - parseIso(from).getTime();
  return Math.round(ms / 86_400_000);
}

/** `25/11/2026` → `2026-11-25`, or null when invalid. */
export function parseDisplayDate(value: string): IsoDate | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!m) return null;
  const [, d, mo, y] = m;
  const date = new Date(Number(y), Number(mo) - 1, Number(d));
  if (date.getDate() !== Number(d) || date.getMonth() !== Number(mo) - 1) return null;
  return toIsoDate(date);
}

/** Saturday-based week start (Libyan working week starts on Sunday; calendar shows Sat→Fri). */
export function weekStart(iso: IsoDate): IsoDate {
  const d = parseIso(iso);
  const diff = (d.getDay() + 1) % 7; // Saturday = 6 → 0
  d.setDate(d.getDate() - diff);
  return toIsoDate(d);
}

const WEEKDAY_KEYS = [
  'weekdays.sun',
  'weekdays.mon',
  'weekdays.tue',
  'weekdays.wed',
  'weekdays.thu',
  'weekdays.fri',
  'weekdays.sat',
] as const satisfies readonly TKey[];

export function weekdayName(iso: IsoDate): string {
  return t(WEEKDAY_KEYS[parseIso(iso).getDay()] ?? 'weekdays.sat');
}

export function ageOn(birthDate: IsoDate, on: IsoDate): number {
  const b = parseIso(birthDate);
  const o = parseIso(on);
  let age = o.getFullYear() - b.getFullYear();
  if (o.getMonth() < b.getMonth() || (o.getMonth() === b.getMonth() && o.getDate() < b.getDate())) age -= 1;
  return age;
}
