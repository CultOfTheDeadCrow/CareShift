import { describe, expect, it } from 'vitest';

import type { Entry } from '../../api/types';
import { usedDays, usedDaysForParent } from './usedDays';

// This file must pass under `npm run test:tz` as well as the host timezone —
// usedDays is built entirely on eachYmdInclusive's Date-free arithmetic.

function makeEntry(over: Partial<Entry>): Entry {
  return {
    id: 'e',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-01-01',
    endDate: '2026-01-01',
    noteStatus: 'not_needed',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

describe('usedDays — distinct-date union (D-01, Pitfall 7)', () => {
  it('counts a shared date once across two overlapping episodes for the same parent+child', () => {
    const entries = [
      makeEntry({ id: 'e1', startDate: '2026-03-02', endDate: '2026-03-05' }),
      makeEntry({ id: 'e2', startDate: '2026-03-04', endDate: '2026-03-07' }),
    ];
    expect(usedDays(entries, 'p1', 'c1', '2026')).toBe(6);
  });

  it('keeps a shared date independent for a different child', () => {
    const entries = [
      makeEntry({ id: 'e1', childId: 'c1', startDate: '2026-03-02', endDate: '2026-03-02' }),
      makeEntry({ id: 'e2', childId: 'c2', startDate: '2026-03-02', endDate: '2026-03-02' }),
    ];
    expect(usedDays(entries, 'p1', 'c1', '2026')).toBe(1);
    expect(usedDays(entries, 'p1', 'c2', '2026')).toBe(1);
  });

  it('keeps a shared date independent for a different parent', () => {
    const entries = [
      makeEntry({ id: 'e1', parentId: 'p1', startDate: '2026-03-02', endDate: '2026-03-02' }),
      makeEntry({ id: 'e2', parentId: 'p2', startDate: '2026-03-02', endDate: '2026-03-02' }),
    ];
    expect(usedDays(entries, 'p1', 'c1', '2026')).toBe(1);
    expect(usedDays(entries, 'p2', 'c1', '2026')).toBe(1);
  });

  it('buckets each enumerated date by its own year prefix across a year boundary (Pitfall 1)', () => {
    const entries = [
      makeEntry({ id: 'e1', startDate: '2026-12-30', endDate: '2026-12-31' }),
      makeEntry({ id: 'e2', startDate: '2027-01-01', endDate: '2027-01-02' }),
    ];
    expect(usedDays(entries, 'p1', 'c1', '2026')).toBe(2);
    expect(usedDays(entries, 'p1', 'c1', '2027')).toBe(2);
  });

  it('returns 0 for an empty entries list', () => {
    expect(usedDays([], 'p1', 'c1', '2026')).toBe(0);
  });

  it('is a pure function — the same arguments return the identical integer twice', () => {
    const entries = [makeEntry({ startDate: '2026-03-02', endDate: '2026-03-05' })];
    expect(usedDays(entries, 'p1', 'c1', '2026')).toBe(
      usedDays(entries, 'p1', 'c1', '2026'),
    );
  });
});

describe('usedDaysForParent — unions dates across children (Assumption A1, QUOTA-02)', () => {
  it('counts a date once when two different children are logged for the same parent on the same day', () => {
    const entries = [
      makeEntry({
        id: 'e1',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2026-03-02',
        endDate: '2026-03-02',
      }),
      makeEntry({
        id: 'e2',
        childId: 'c2',
        parentId: 'p1',
        startDate: '2026-03-02',
        endDate: '2026-03-02',
      }),
    ];
    expect(usedDaysForParent(entries, 'p1', '2026')).toBe(1);
  });

  it('sums distinct dates across children when they do not overlap', () => {
    const entries = [
      makeEntry({
        id: 'e1',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2026-03-02',
        endDate: '2026-03-02',
      }),
      makeEntry({
        id: 'e2',
        childId: 'c2',
        parentId: 'p1',
        startDate: '2026-03-03',
        endDate: '2026-03-03',
      }),
    ];
    expect(usedDaysForParent(entries, 'p1', '2026')).toBe(2);
  });
});
