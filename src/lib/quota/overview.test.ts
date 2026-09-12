import { describe, expect, it } from 'vitest';

import type { Child, Entry, Parent } from '../../api/types';
import { buildOverview } from './overview';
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
      { parentId: 'p1', parentName: 'Anna', used: 1, limit: 15 },
      { parentId: 'p2', parentName: 'Ben', used: 0, limit: 15 },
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
