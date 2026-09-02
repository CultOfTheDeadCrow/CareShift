import { describe, expect, it } from 'vitest';

import { dayCount, dayCountLabel, formatDateRange } from './entryDisplay';

// This file must pass under `npm run test:tz` (TZ=America/Los_Angeles) as well
// as the host timezone — every helper works on split integers via Date.UTC and
// never constructs a Date from a date string.

describe('dayCount — inclusive calendar-day count (LOG-03)', () => {
  it('is 1 for a single day', () => {
    expect(dayCount('2026-03-04', '2026-03-04')).toBe(1);
  });

  it('is 2 for two touching days — they never merge into one', () => {
    expect(dayCount('2026-03-04', '2026-03-05')).toBe(2);
  });

  it('is 3 for a three-day range', () => {
    expect(dayCount('2026-03-04', '2026-03-06')).toBe(3);
  });

  it('spans the 2026 spring-forward (29 Mar) with no off-by-one', () => {
    expect(dayCount('2026-03-28', '2026-03-30')).toBe(3);
  });

  it('spans the 2026 fall-back (25 Oct) with no off-by-one', () => {
    expect(dayCount('2026-10-24', '2026-10-26')).toBe(3);
  });

  it('never returns 0 or a fraction — a reversed range floors at 1', () => {
    expect(dayCount('2026-03-06', '2026-03-04')).toBe(1);
  });
});

describe('dayCountLabel — singular / plural (D-16)', () => {
  it('is singular at exactly one', () => {
    expect(dayCountLabel(1)).toBe('1 day');
  });

  it('is plural above one', () => {
    expect(dayCountLabel(3)).toBe('3 days');
  });
});

describe('formatDateRange — the three UI-SPEC shapes', () => {
  it('single day → "4 Mar 2026"', () => {
    expect(formatDateRange('2026-03-04', '2026-03-04')).toBe('4 Mar 2026');
  });

  it('same month → "3–5 Mar 2026" (unspaced en dash)', () => {
    expect(formatDateRange('2026-03-03', '2026-03-05')).toBe('3–5 Mar 2026');
  });

  it('same year, different month → "28 Feb – 3 Mar 2026" (spaced en dash)', () => {
    expect(formatDateRange('2026-02-28', '2026-03-03')).toBe('28 Feb – 3 Mar 2026');
  });

  it('does not shift a day across a DST transition', () => {
    expect(formatDateRange('2026-03-28', '2026-03-30')).toBe('28–30 Mar 2026');
    expect(formatDateRange('2026-10-24', '2026-10-26')).toBe('24–26 Oct 2026');
  });
});
