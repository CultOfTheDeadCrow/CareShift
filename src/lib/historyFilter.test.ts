import { describe, expect, it } from 'vitest';

import type { Entry } from '../api/types';
import { FILTER_ALL, filterEntries, yearOptions } from './historyFilter';

function entry(over: Partial<Entry>): Entry {
  return {
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-04',
    endDate: '2026-03-04',
    noteStatus: 'pending',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-03-04 00:00:00.000Z',
    updatedAt: '2026-03-04 00:00:00.000Z',
    ...over,
  };
}

describe('filterEntries', () => {
  it('the year filter always narrows — an entry from another year is excluded even with sentinel child/parent', () => {
    const rows = [
      entry({ id: 'a', startDate: '2026-01-02', endDate: '2026-01-02' }),
      entry({ id: 'b', startDate: '2025-12-30', endDate: '2025-12-30' }),
    ];
    const out = filterEntries(rows, {
      childId: FILTER_ALL,
      parentId: FILTER_ALL,
      year: '2026',
    });
    expect(out.map((e) => e.id)).toEqual(['a']);
  });

  it('preserves the input order exactly — filtering never re-sorts', () => {
    const rows = [
      entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-01', childId: 'c1' }),
      entry({ id: 'b', startDate: '2026-09-09', endDate: '2026-09-09', childId: 'c2' }),
      entry({ id: 'c', startDate: '2026-05-05', endDate: '2026-05-05', childId: 'c1' }),
      entry({ id: 'd', startDate: '2026-02-02', endDate: '2026-02-02', childId: 'c1' }),
    ];
    const out = filterEntries(rows, {
      childId: 'c1',
      parentId: FILTER_ALL,
      year: '2026',
    });
    expect(out.map((e) => e.id)).toEqual(['a', 'c', 'd']);
  });

  it('an entry whose start year differs from the requested year is excluded', () => {
    const rows = [entry({ id: 'a', startDate: '2024-06-01', endDate: '2024-06-01' })];
    expect(
      filterEntries(rows, { childId: FILTER_ALL, parentId: FILTER_ALL, year: '2026' }),
    ).toEqual([]);
  });

  it('a concrete child filter excludes other children; the sentinel matches every child', () => {
    const rows = [
      entry({ id: 'a', childId: 'c1' }),
      entry({ id: 'b', childId: 'c2' }),
    ];
    expect(
      filterEntries(rows, { childId: 'c1', parentId: FILTER_ALL, year: '2026' }).map(
        (e) => e.id,
      ),
    ).toEqual(['a']);
    expect(
      filterEntries(rows, {
        childId: FILTER_ALL,
        parentId: FILTER_ALL,
        year: '2026',
      }).map((e) => e.id),
    ).toEqual(['a', 'b']);
  });

  it('a concrete parent filter excludes other parents; the sentinel matches every parent', () => {
    const rows = [
      entry({ id: 'a', parentId: 'p1' }),
      entry({ id: 'b', parentId: 'p2' }),
    ];
    expect(
      filterEntries(rows, { childId: FILTER_ALL, parentId: 'p2', year: '2026' }).map(
        (e) => e.id,
      ),
    ).toEqual(['b']);
    expect(
      filterEntries(rows, {
        childId: FILTER_ALL,
        parentId: FILTER_ALL,
        year: '2026',
      }).map((e) => e.id),
    ).toEqual(['a', 'b']);
  });

  it('an empty input array returns an empty array, never throws', () => {
    expect(
      filterEntries([], { childId: FILTER_ALL, parentId: FILTER_ALL, year: '2026' }),
    ).toEqual([]);
  });

  it('returns a new array, not the input reference', () => {
    const rows = [entry({ id: 'a' })];
    const out = filterEntries(rows, {
      childId: FILTER_ALL,
      parentId: FILTER_ALL,
      year: '2026',
    });
    expect(out).not.toBe(rows);
  });
});

describe('yearOptions', () => {
  it('with no entries returns exactly the current year', () => {
    expect(yearOptions([], '2026')).toEqual(['2026']);
  });

  it('with entries in 2024 and 2026 and a current year of 2026 returns 2026 then 2024, descending, no duplicate', () => {
    const rows = [
      entry({ startDate: '2024-02-02', endDate: '2024-02-02' }),
      entry({ startDate: '2026-08-08', endDate: '2026-08-08' }),
      entry({ startDate: '2026-01-01', endDate: '2026-01-01' }),
    ];
    expect(yearOptions(rows, '2026')).toEqual(['2026', '2024']);
  });

  it('with entries only in a past year returns that year and the current year, descending', () => {
    const rows = [entry({ startDate: '2023-05-05', endDate: '2023-05-05' })];
    expect(yearOptions(rows, '2026')).toEqual(['2026', '2023']);
  });
});
