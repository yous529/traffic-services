import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatTime, parseDisplayDate, weekStart } from '../format';
import { genderFromNationalId, libyanPhone, money, nationalId, password } from '../validation';

describe('formatting (spec 0.3)', () => {
  it('formats dinars with three decimals', () => {
    expect(formatMoney(150)).toBe('150.000 د.ل');
  });
  it('formats dates as dd/mm/yyyy and times in 12h', () => {
    expect(formatDate('2026-11-25')).toBe('25/11/2026');
    expect(formatTime('10:30')).toBe('10:30 ص');
    expect(formatTime('12:30')).toBe('12:30 م');
    expect(formatTime('00:05')).toBe('12:05 ص');
  });
  it('parses display dates strictly', () => {
    expect(parseDisplayDate('25/11/2026')).toBe('2026-11-25');
    expect(parseDisplayDate('31/02/2026')).toBeNull();
  });
  it('weeks start on Saturday', () => {
    expect(weekStart('2026-11-26')).toBe('2026-11-21');
  });
});

describe('business rules (spec 0.8)', () => {
  it('national number: 12 digits starting with 1 or 2; gender is derived', () => {
    expect(nationalId('119972091450', undefined)).toBeNull();
    expect(nationalId('319972091450', undefined)).not.toBeNull();
    expect(nationalId('11997209145', undefined)).not.toBeNull();
    expect(genderFromNationalId('2...')).toBe('FEMALE');
    expect(genderFromNationalId('1...')).toBe('MALE');
  });
  it('Libyan phone: 10 digits starting with 09', () => {
    expect(libyanPhone('0912345678', undefined)).toBeNull();
    expect(libyanPhone('0812345678', undefined)).not.toBeNull();
  });
  it('password: 8+ chars with a letter and a digit', () => {
    expect(password('abcdefg1', undefined)).toBeNull();
    expect(password('abcdefgh', undefined)).not.toBeNull();
  });
  it('fine amounts accept up to three decimals', () => {
    expect(money('150.000', undefined)).toBeNull();
    expect(money('1.2345', undefined)).not.toBeNull();
  });
});
