import { describe, expect, it } from 'vitest';

import { bornLine, isActive } from './childDisplay';

describe('bornLine', () => {
  it('formats a YYYY-MM-DD string as "Born D MMM YYYY" without zero-padding the day', () => {
    expect(bornLine('2019-04-25')).toBe('Born 25 Apr 2019');
    expect(bornLine('2020-01-02')).toBe('Born 2 Jan 2020');
  });

  it('returns null when there is no birthdate', () => {
    expect(bornLine(null)).toBeNull();
  });

  it('does not shift the date near a year boundary (runs identically under any TZ)', () => {
    expect(bornLine('2019-12-31')).toBe('Born 31 Dec 2019');
    expect(bornLine('2020-01-01')).toBe('Born 1 Jan 2020');
  });

  it('returns null for a malformed value rather than throwing', () => {
    expect(bornLine('not-a-date')).toBeNull();
    expect(bornLine('2019-13-01')).toBeNull();
  });
});

describe('isActive', () => {
  const base = { id: 'x', name: 'A', birthDate: null, createdAt: 'c', updatedAt: 'u' };

  it('is true when archivedAt is null', () => {
    expect(isActive({ ...base, archivedAt: null })).toBe(true);
  });

  it('is false when archivedAt is a date', () => {
    expect(isActive({ ...base, archivedAt: '2026-08-29' })).toBe(false);
  });
});
