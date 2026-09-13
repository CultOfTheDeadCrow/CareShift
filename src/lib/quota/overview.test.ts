import { describe, expect, it } from 'vitest';

import type { Child, Entry, Parent, YearConfig } from '../../api/types';
import { buildOverview, needsAttention } from './overview';
import { resolveYearConfig } from './yearConfig';
import type { ResolvedLimits } from './yearConfig';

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

function parent(over: Partial<Parent>): Parent {
  return { id: 'p1', displayName: 'Anna', ...over };
}

function entry(over: Partial<Entry>): Entry {
  return {
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-02',
    endDate: '2026-03-02',
    noteStatus: 'not_needed',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

const LIMITS: ResolvedLimits = {
  perChildLimit: 15,
  perParentCap: 35,
  sourceYear: 2026,
  isInherited: false,
};

describe('buildOverview — the pure Overview view-model (D-03)', () => {
  it('renders one card per child in input order, each cell carrying parentId/used/limit', () => {
    const children = [child({ id: 'c1', name: 'Mila' }), child({ id: 'c2', name: 'Jonas' })];
    const parents = [
      parent({ id: 'p1', displayName: 'Anna' }),
      parent({ id: 'p2', displayName: 'Ben' }),
    ];
    const entries = [
      entry({ childId: 'c1', parentId: 'p1', startDate: '2026-03-02', endDate: '2026-03-02' }),
    ];

    const model = buildOverview({ entries, children, parents, year: '2026', limits: LIMITS });

    expect(model.childCards.map((c) => c.childId)).toEqual(['c1', 'c2']);
    expect(model.childCards[0].cells).toEqual([
      { parentId: 'p1', parentName: 'Anna', used: 1, limit: 15, state: 'ok', remaining: 14, over: 0 },
      { parentId: 'p2', parentName: 'Ben', used: 0, limit: 15, state: 'ok', remaining: 15, over: 0 },
    ]);
  });

  it('yields an empty childCards array for zero children, not a throw', () => {
    const model = buildOverview({ entries: [], children: [], parents: [], year: '2026', limits: LIMITS });
    expect(model.childCards).toEqual([]);
  });

  it('never produces a negative used figure', () => {
    const children = [child({ id: 'c1' })];
    const parents = [parent({ id: 'p1' })];
    const model = buildOverview({ entries: [], children, parents, year: '2026', limits: LIMITS });
    expect(model.childCards[0].cells[0].used).toBeGreaterThanOrEqual(0);
  });

  it('renders limit: 0 for every cell when limits is null, instead of NaN', () => {
    const children = [child({ id: 'c1' })];
    const parents = [parent({ id: 'p1' })];
    const model = buildOverview({ entries: [], children, parents, year: '2026', limits: null });
    expect(model.childCards[0].cells[0].limit).toBe(0);
  });

  it('marks a card archived when the child has an archivedAt date', () => {
    const children = [child({ id: 'c1', archivedAt: '2026-01-01' })];
    const parents = [parent({ id: 'p1' })];
    const model = buildOverview({ entries: [], children, parents, year: '2026', limits: LIMITS });
    expect(model.childCards[0].archived).toBe(true);
  });
});

describe('buildOverview — capByParent, the per-parent overall-cap row set (D-06, QUOTA-02)', () => {
  it('yields one cap row per parent in parents order, using QUOTA_NEAR_PARENT for state', () => {
    const children = [child({ id: 'c1' })];
    const parents = [
      parent({ id: 'p1', displayName: 'Anna' }),
      parent({ id: 'p2', displayName: 'Ben' }),
    ];
    const entries = [
      entry({ childId: 'c1', parentId: 'p1', startDate: '2026-03-02', endDate: '2026-03-02' }),
    ];

    const model = buildOverview({ entries, children, parents, year: '2026', limits: LIMITS });

    expect(model.capByParent).toEqual([
      { parentId: 'p1', parentName: 'Anna', used: 1, cap: 35, state: 'ok', remaining: 34, over: 0 },
      { parentId: 'p2', parentName: 'Ben', used: 0, cap: 35, state: 'ok', remaining: 35, over: 0 },
    ]);
  });

  it('builds cap: 0 rows (never NaN) when limits is null', () => {
    const children = [child({ id: 'c1' })];
    const parents = [parent({ id: 'p1' })];
    const model = buildOverview({ entries: [], children, parents, year: '2026', limits: null });
    expect(model.capByParent[0]).toEqual({
      parentId: 'p1',
      parentName: 'Anna',
      used: 0,
      cap: 0,
      state: 'at_limit',
      remaining: 0,
      over: 0,
    });
  });

  it('the ROADMAP "both meters" fixture: a parent under every per-child limit but over the overall cap', () => {
    // Small limits so the fixture is legible: perChildLimit 15, perParentCap 8.
    const smallCapLimits: ResolvedLimits = {
      perChildLimit: 15,
      perParentCap: 8,
      sourceYear: 2026,
      isInherited: false,
    };
    const children = [child({ id: 'c1', name: 'Mila' }), child({ id: 'c2', name: 'Jonas' })];
    const parents = [parent({ id: 'p1', displayName: 'Anna' })];
    const entries = [
      // 5 distinct days on c1, 5 distinct days on c2 (non-overlapping dates) —
      // each per-child cell is well under 15, but the union is 10 > 8 (cap).
      entry({ childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-05' }),
      entry({ childId: 'c2', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-05' }),
    ];

    const model = buildOverview({
      entries,
      children,
      parents,
      year: '2026',
      limits: smallCapLimits,
    });

    // Every per-child cell for this parent is ok/near — never at_limit/over.
    for (const card of model.childCards) {
      const cell = card.cells.find((c) => c.parentId === 'p1')!;
      expect(cell.used).toBe(5);
      expect(['ok', 'near']).toContain(cell.state);
    }

    // The parent's cap row is over: used=10, cap=8, over=2.
    const capRow = model.capByParent.find((r) => r.parentId === 'p1')!;
    expect(capRow.used).toBe(10);
    expect(capRow.state).toBe('over');
    expect(capRow.over).toBe(2);
  });

  it('adding a 2027 year_configs row leaves the model built for 2026 deep-equal to before the row existed (CONF-02)', () => {
    const configsBefore: YearConfig[] = [
      { id: 'yc1', year: 2026, perChildLimit: 15, perParentCap: 35 },
    ];
    const configsAfter: YearConfig[] = [
      ...configsBefore,
      { id: 'yc2', year: 2027, perChildLimit: 10, perParentCap: 25 },
    ];

    const children = [child({ id: 'c1' })];
    const parents = [parent({ id: 'p1' })];
    const entries = [entry({ childId: 'c1', parentId: 'p1' })];

    const limitsBefore = resolveYearConfig(configsBefore, 2026);
    const limitsAfter = resolveYearConfig(configsAfter, 2026);
    expect(limitsAfter).toEqual(limitsBefore);

    const modelBefore = buildOverview({ entries, children, parents, year: '2026', limits: limitsBefore });
    const modelAfter = buildOverview({ entries, children, parents, year: '2026', limits: limitsAfter });
    expect(modelAfter).toEqual(modelBefore);
  });

  it('two overlapping episodes for the same parent across different children contribute their shared date once to the cap row', () => {
    const children = [child({ id: 'c1', name: 'Mila' }), child({ id: 'c2', name: 'Jonas' })];
    const parents = [parent({ id: 'p1' })];
    const entries = [
      entry({ childId: 'c1', parentId: 'p1', startDate: '2026-03-02', endDate: '2026-03-02' }),
      entry({ childId: 'c2', parentId: 'p1', startDate: '2026-03-02', endDate: '2026-03-02' }),
    ];

    const model = buildOverview({ entries, children, parents, year: '2026', limits: LIMITS });

    const capRow = model.capByParent.find((r) => r.parentId === 'p1')!;
    expect(capRow.used).toBe(1);
  });
});

describe('needsAttention — the paperwork-gap derivation (D-12/D-13, ALERT-03/04)', () => {
  it('sorts rows ascending by startDate, with an id tiebreaker for a shared date', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const entries = [
      entry({ id: 'e2', startDate: '2026-03-05', endDate: '2026-03-05', noteStatus: 'pending' }),
      entry({ id: 'e1', startDate: '2026-03-05', endDate: '2026-03-05', noteStatus: 'pending' }),
      entry({ id: 'e3', startDate: '2026-01-10', endDate: '2026-01-10', noteStatus: 'pending' }),
    ];

    const rows = needsAttention(entries, children, '2026');

    expect(rows.map((r) => r.entryId)).toEqual(['e3', 'e1', 'e2']);
  });

  it('excludes an entry with a received note and a reimbursed submission — no row produced', () => {
    const children = [child({ id: 'c1' })];
    const entries = [entry({ id: 'e1', noteStatus: 'received', submissionStatus: 'reimbursed' })];

    expect(needsAttention(entries, children, '2026')).toEqual([]);
  });

  it('lists both reasons, note-then-submission, for a row with both gaps', () => {
    const children = [child({ id: 'c1', name: 'Mila' })];
    const entries = [
      entry({ id: 'e1', noteStatus: 'pending', submissionStatus: 'not_submitted' }),
    ];

    const rows = needsAttention(entries, children, '2026');

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      entryId: 'e1',
      childName: 'Mila',
      reasons: ['Note pending', 'Not submitted'],
    });
  });

  it('excludes an entry whose year does not match the requested year', () => {
    const children = [child({ id: 'c1' })];
    const entries = [
      entry({ id: 'e1', startDate: '2025-03-02', endDate: '2025-03-02', noteStatus: 'pending' }),
    ];

    expect(needsAttention(entries, children, '2026')).toEqual([]);
  });

  it('resolves an unknown child to a neutral placeholder rather than throwing', () => {
    const entries = [entry({ id: 'e1', childId: 'missing', noteStatus: 'pending' })];

    expect(() => needsAttention(entries, [], '2026')).not.toThrow();
    expect(needsAttention(entries, [], '2026')[0].childName).toBeTruthy();
  });

  it('returns a deeply equal result across repeated calls with the same inputs', () => {
    const children = [child({ id: 'c1' })];
    const entries = [entry({ id: 'e1', noteStatus: 'pending' })];

    expect(needsAttention(entries, children, '2026')).toEqual(needsAttention(entries, children, '2026'));
  });
});
