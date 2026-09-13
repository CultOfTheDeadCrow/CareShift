import { describe, expect, it } from 'vitest';

import type { Child, Entry } from '../api/types';
import { buildYearSummary, yearSummaryText } from './yearSummary';

function child(over: Partial<Child>): Child {
  return {
    id: 'c1',
    name: 'Mila',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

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

const parentNameOf = (parentId: string) => (parentId === 'p1' ? 'Anna' : 'Ben');

describe('buildYearSummary', () => {
  it('groups by child in the given children array order, regardless of row count', () => {
    const children = [child({ id: 'c1', name: 'Mila' }), child({ id: 'c2', name: 'Jonas' })];
    const entries = [
      entry({ id: 'e1', childId: 'c2', startDate: '2026-02-01', endDate: '2026-02-01' }),
      entry({ id: 'e2', childId: 'c1', startDate: '2026-03-01', endDate: '2026-03-01' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups.map((g) => g.childId)).toEqual(['c1', 'c2']);
  });

  it('omits a child with zero entries in the year entirely, not with an empty rows array', () => {
    const children = [child({ id: 'c1', name: 'Mila' }), child({ id: 'c2', name: 'Jonas' })];
    const entries = [entry({ id: 'e1', childId: 'c1', startDate: '2026-03-01', endDate: '2026-03-01' })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups.map((g) => g.childId)).toEqual(['c1']);
  });

  it('includes an entry whose startDate is exactly {year}-01-01', () => {
    const children = [child({ id: 'c1' })];
    const entries = [entry({ id: 'e1', startDate: '2026-01-01', endDate: '2026-01-01' })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows.map((r) => r.entryId)).toEqual(['e1']);
  });

  it('includes an entry whose startDate is exactly {year}-12-31', () => {
    const children = [child({ id: 'c1' })];
    const entries = [entry({ id: 'e1', startDate: '2026-12-31', endDate: '2026-12-31' })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows.map((r) => r.entryId)).toEqual(['e1']);
  });

  it('excludes an entry whose startDate is {year-1}-12-31 even if endDate falls inside the year', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e1', startDate: '2025-12-31', endDate: '2026-01-02' }),
      entry({ id: 'e2', startDate: '2026-01-05', endDate: '2026-01-05' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows.map((r) => r.entryId)).toEqual(['e2']);
  });

  it('orders two episodes with the same startDate by ascending entryId, stably across two calls', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'z9', startDate: '2026-04-01', endDate: '2026-04-01' }),
      entry({ id: 'a1', startDate: '2026-04-01', endDate: '2026-04-01' }),
    ];
    const first = buildYearSummary(entries, children, parentNameOf, '2026');
    const second = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(first[0].rows.map((r) => r.entryId)).toEqual(['a1', 'z9']);
    expect(second[0].rows.map((r) => r.entryId)).toEqual(['a1', 'z9']);
  });

  it('orders rows within a child by startDate ascending, then entryId ascending', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e2', startDate: '2026-05-01', endDate: '2026-05-01' }),
      entry({ id: 'e1', startDate: '2026-02-01', endDate: '2026-02-01' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows.map((r) => r.entryId)).toEqual(['e1', 'e2']);
  });

  it('renders two back-to-back episodes as two separate rows, never merged', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e1', startDate: '2026-03-01', endDate: '2026-03-03' }),
      entry({ id: 'e2', startDate: '2026-03-04', endDate: '2026-03-06' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows).toHaveLength(2);
    expect(groups[0].rows.map((r) => r.entryId)).toEqual(['e1', 'e2']);
  });

  it('days equals dayCount(startDate, endDate) exactly, including 1 for a single-day episode; totalDays is the integer sum', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e1', startDate: '2026-03-01', endDate: '2026-03-01' }),
      entry({ id: 'e2', startDate: '2026-04-01', endDate: '2026-04-03' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows.find((r) => r.entryId === 'e1')?.days).toBe(1);
    expect(groups[0].rows.find((r) => r.entryId === 'e2')?.days).toBe(3);
    expect(groups[0].totalDays).toBe(4);
  });

  it('noteLabel and submissionLabel equal the matching badgeLabel from the existing option arrays', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e1', noteStatus: 'received', submissionStatus: 'reimbursed' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows[0].noteLabel).toBe('Note received');
    expect(groups[0].rows[0].submissionLabel).toBe('Reimbursed');
  });

  it('an unrecognised stored status value falls back to the raw value rather than throwing', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({
        id: 'e1',
        // Deliberately invalid at the type level to prove the runtime fallback.
        noteStatus: 'unknown_value' as Entry['noteStatus'],
      }),
    ];
    expect(() => buildYearSummary(entries, children, parentNameOf, '2026')).not.toThrow();
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows[0].noteLabel).toBe('unknown_value');
  });

  it('parentName comes from the injected parentNameOf callback', () => {
    const children = [child({ id: 'c1' })];
    const entries = [entry({ id: 'e1', parentId: 'p2' })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(groups[0].rows[0].parentName).toBe('Ben');
  });

  it('never carries or reads the comment field — a sentinel comment appears nowhere in the result', () => {
    const children = [child({ id: 'c1' })];
    const sentinel = 'SENTINEL_PRIVATE_COMMENT_MUST_NOT_LEAK';
    const entries = [entry({ id: 'e1', comment: sentinel })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    expect(JSON.stringify(groups)).not.toContain(sentinel);
  });

  it('an empty entries array with non-empty children returns an empty array', () => {
    const children = [child({ id: 'c1' }), child({ id: 'c2' })];
    expect(buildYearSummary([], children, parentNameOf, '2026')).toEqual([]);
  });

  it('empty children returns an empty array', () => {
    const entries = [entry({ id: 'e1' })];
    expect(buildYearSummary(entries, [], parentNameOf, '2026')).toEqual([]);
  });
});

describe('yearSummaryText', () => {
  it('returns a plain string beginning with a line containing the year', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const entries = [entry({ id: 'e1' })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    const text = yearSummaryText(groups, '2026');
    expect(text.split('\n')[0]).toContain('2026');
  });

  it('contains one line per row carrying the date range, day count, parent name and both status labels', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const entries = [
      entry({
        id: 'e1',
        startDate: '2026-03-01',
        endDate: '2026-03-03',
        noteStatus: 'received',
        submissionStatus: 'submitted',
      }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    const text = yearSummaryText(groups, '2026');
    expect(text).toContain('Anna');
    expect(text).toContain('Note received');
    expect(text).toContain('Submitted');
    expect(text).toContain('3');
  });

  it('contains a per-child total line', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const entries = [
      entry({ id: 'e1', startDate: '2026-03-01', endDate: '2026-03-01' }),
      entry({ id: 'e2', startDate: '2026-04-01', endDate: '2026-04-02' }),
    ];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    const text = yearSummaryText(groups, '2026');
    expect(text).toMatch(/Total.*3/);
  });

  it('contains no HTML markup and no sentinel comment value', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const sentinel = 'SENTINEL_PRIVATE_COMMENT_MUST_NOT_LEAK';
    const entries = [entry({ id: 'e1', comment: sentinel })];
    const groups = buildYearSummary(entries, children, parentNameOf, '2026');
    const text = yearSummaryText(groups, '2026');
    expect(text).not.toContain('<');
    expect(text).not.toContain('>');
    expect(text).not.toContain(sentinel);
  });

  it('returns a short, non-empty string for an empty groups array rather than throwing', () => {
    expect(() => yearSummaryText([], '2026')).not.toThrow();
    const text = yearSummaryText([], '2026');
    expect(text.length).toBeGreaterThan(0);
    expect(text).toContain('2026');
  });
});
