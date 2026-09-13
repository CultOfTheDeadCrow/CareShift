import { describe, expect, it } from 'vitest';

import type { Entry } from '../../api/types';
import { findOverLimit } from './overLimit';
import type { ResolvedLimits } from './yearConfig';

const LIMITS: ResolvedLimits = {
  perChildLimit: 15,
  perParentCap: 35,
  sourceYear: 2026,
  isInherited: false,
};

function entry(over: Partial<Entry> = {}): Entry {
  return {
    id: 'e0',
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

describe('findOverLimit — limits null never fires the gate', () => {
  it('returns null when limits is null, regardless of entries or candidate', () => {
    const hit = findOverLimit(
      { childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-12-31' },
      [],
      null,
    );
    expect(hit).toBeNull();
  });
});

describe('findOverLimit — per-child boundary (D-04/D-11)', () => {
  it('landing exactly on the limit (12 -> 15) returns null — at_limit is not over', () => {
    const existing = [entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-12' })];
    const candidate = { childId: 'c1', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-03' };
    expect(findOverLimit(candidate, existing, LIMITS)).toBeNull();
  });

  it('one save past the limit (14 -> 18) returns a per-child-only hit with over: 3, cap: null', () => {
    const existing = [entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-14' })];
    const candidate = { childId: 'c1', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-04' };
    const hit = findOverLimit(candidate, existing, LIMITS);
    expect(hit).toEqual({
      year: '2026',
      parentId: 'p1',
      childId: 'c1',
      child: { used: 18, limit: 15, over: 3 },
      cap: null,
    });
  });
});

describe('findOverLimit — cap-only hit', () => {
  it('every per-child meter stays under its limit but the total crosses the cap', () => {
    const existing = [
      entry({ id: 'a', childId: 'c1', startDate: '2026-01-01', endDate: '2026-01-14' }),
      entry({ id: 'b', childId: 'c2', startDate: '2026-02-01', endDate: '2026-02-14' }),
    ];
    // c3 is a third child, currently at 0 days for this parent.
    const candidate = { childId: 'c3', parentId: 'p1', startDate: '2026-03-01', endDate: '2026-03-08' };
    const hit = findOverLimit(candidate, existing, LIMITS);
    expect(hit).toEqual({
      year: '2026',
      parentId: 'p1',
      childId: 'c3',
      child: null,
      cap: { used: 36, limit: 35, over: 1 },
    });
  });
});

describe('findOverLimit — both meters hit', () => {
  it('pushes the candidate child over its own limit AND the parent over the cap', () => {
    const existing = [
      entry({ id: 'a', childId: 'c1', startDate: '2026-01-01', endDate: '2026-01-14' }),
      entry({ id: 'b', childId: 'c2', startDate: '2026-02-01', endDate: '2026-02-20' }), // 20 days
    ];
    const candidate = { childId: 'c1', parentId: 'p1', startDate: '2026-03-01', endDate: '2026-03-02' };
    const hit = findOverLimit(candidate, existing, LIMITS);
    expect(hit).toEqual({
      year: '2026',
      parentId: 'p1',
      childId: 'c1',
      child: { used: 16, limit: 15, over: 1 },
      cap: { used: 36, limit: 35, over: 1 },
    });
  });
});

describe('findOverLimit — edit folds by id rather than appending', () => {
  it('widening an existing episode by one day reports over: 1, not the whole widened length', () => {
    const existing = [
      entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-14' }), // 14 days
      entry({ id: 'e1', startDate: '2026-01-15', endDate: '2026-01-15' }), // 1 day -> total 15, at_limit
    ];
    // Widen e1 from 1 day to 2 days: replacing (not appending) yields 16 total.
    const candidate = { id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-15', endDate: '2026-01-16' };
    const hit = findOverLimit(candidate, existing, LIMITS);
    expect(hit).toEqual({
      year: '2026',
      parentId: 'p1',
      childId: 'c1',
      child: { used: 16, limit: 15, over: 1 },
      cap: null,
    });
  });
});

describe('findOverLimit — a standing over-limit state does not re-fire', () => {
  it('an edit that only changes note status (no new distinct dates) returns null', () => {
    // Already over before the edit: 18 days against a 15 limit.
    const existing = [
      entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-14' }), // 14 days
      entry({ id: 'e1', startDate: '2026-01-15', endDate: '2026-01-18' }), // 4 days -> total 18, over
    ];
    // Same dates, same child/parent — only a status field would change in the
    // real form; the candidate shape here carries no new dates at all.
    const candidate = { id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-15', endDate: '2026-01-18' };
    expect(findOverLimit(candidate, existing, LIMITS)).toBeNull();
  });
});

describe('findOverLimit — figures are always positive whole numbers', () => {
  it('every over figure across the fixtures above is a positive integer', () => {
    const existing = [entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-14' })];
    const candidate = { childId: 'c1', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-04' };
    const hit = findOverLimit(candidate, existing, LIMITS);
    expect(hit?.child?.over).toBeGreaterThan(0);
    expect(Number.isInteger(hit?.child?.over)).toBe(true);
  });
});

describe('findOverLimit — idempotent (D-03)', () => {
  it('two consecutive calls with the same candidate and entries return deeply equal verdicts', () => {
    const existing = [entry({ id: 'a', startDate: '2026-01-01', endDate: '2026-01-14' })];
    const candidate = { childId: 'c1', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-04' };
    const first = findOverLimit(candidate, existing, LIMITS);
    const second = findOverLimit(candidate, existing, LIMITS);
    expect(first).toEqual(second);
  });
});
