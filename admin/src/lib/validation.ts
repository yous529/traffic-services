import { t } from '../i18n';
import type { Gender } from '../domain/enums';
import { parseDisplayDate } from './format';

export type Validator<V, All = unknown> = (value: V, all: All) => string | null;

export const required: Validator<string> = (v) => (v.trim() ? null : t('validation.required'));

/** Libyan mobile: 10 digits starting with 09 (spec §0.8). */
export const libyanPhone: Validator<string> = (v) =>
  /^09\d{8}$/.test(v.trim()) ? null : t('validation.phone');

/** 12 digits, first digit 1 or 2 (spec §0.8). */
export const nationalId: Validator<string> = (v) =>
  /^[12]\d{11}$/.test(v.trim()) ? null : t('validation.nationalId');

/** Gender is derived, never chosen: 1 → male, 2 → female. */
export function genderFromNationalId(id: string): Gender | null {
  if (id.startsWith('1')) return 'MALE';
  if (id.startsWith('2')) return 'FEMALE';
  return null;
}

/** ≥ 8 characters with at least one letter and one digit. */
export const password: Validator<string> = (v) =>
  v.length >= 8 && /\p{L}/u.test(v) && /\d/.test(v) ? null : t('validation.password');

export function intInRange(min: number, max: number): Validator<string> {
  return (v) => {
    if (!/^\d+$/.test(v.trim())) return t('validation.number');
    const n = Number(v);
    if (n < min) return t('validation.min', { min });
    if (n > max) return t('validation.max', { max });
    return null;
  };
}

/** Dinar amount with up to three decimals, > 0. */
export const money: Validator<string> = (v) =>
  /^\d+(\.\d{1,3})?$/.test(v.trim()) && Number(v) > 0 ? null : t('validation.money');

export const displayDate: Validator<string> = (v) => (parseDisplayDate(v) ? null : t('validation.date'));

/** Runs validators in order and returns the first error. */
export function all<V, A = unknown>(...validators: Validator<V, A>[]): Validator<V, A> {
  return (value, values) => {
    for (const validate of validators) {
      const error = validate(value, values);
      if (error) return error;
    }
    return null;
  };
}
