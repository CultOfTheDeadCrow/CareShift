import { describe, expect, it } from 'vitest';

import { todayYmd } from '../api/dates';
import { isValidYmd, ymd } from './date';

describe('isValidYmd', () => {
  it('accepts a real leap-year date', () => {
    expect(isValidYmd('2024-02-29')).toBe(true);
  });

  it('rejects Feb 29 in a non-leap year (must not roll over to Mar 1)', () => {
    expect(isValidYmd('2025-02-29')).toBe(false);
  });

  it('rejects a month that does not exist', () => {
    expect(isValidYmd('2026-13-01')).toBe(false);
  });

  it('rejects a non-zero-padded date string', () => {
    expect(isValidYmd('2026-1-1')).toBe(false);
  });

  it('rejects an empty string', () => {
    expect(isValidYmd('')).toBe(false);
  });

  it('rejects a non-date string', () => {
    expect(isValidYmd('not-a-date')).toBe(false);
  });
});

describe('ymd zod schema', () => {
  it('accepts a plain YYYY-MM-DD date string', () => {
    expect(ymd.safeParse('2026-04-25').success).toBe(true);
  });

  it('rejects a datetime string — a datetime is not a date', () => {
    expect(ymd.safeParse('2026-04-25T00:00:00Z').success).toBe(false);
  });
});

describe('todayYmd', () => {
  it('matches the zero-padded YYYY-MM-DD pattern', () => {
    expect(todayYmd()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('equals the local calendar date built from Date accessors', () => {
    const now = new Date();
    const expected = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getDate()).padStart(2, '0'),
    ].join('-');
    expect(todayYmd()).toBe(expected);
  });
});
