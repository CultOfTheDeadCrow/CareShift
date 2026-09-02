import { describe, expect, it } from 'vitest';

import type { Entry } from '../api/types';
import { findOverlap } from './entryOverlap';

function entry(over: Partial<Entry> & { id: string }): Entry {
  return {
    id: over.id,
    childId: over.childId ?? 'childA',
    parentId: over.parentId ?? 'parent1',
    startDate: over.startDate ?? '2026-03-03',
    endDate: over.endDate ?? '2026-03-05',
    noteStatus: over.noteStatus ?? 'pending',
    submissionStatus: over.submissionStatus ?? 'not_submitted',
    comment: over.comment ?? null,
    createdAt: over.createdAt ?? '2026-03-03 00:00:00.000Z',
    updatedAt: over.updatedAt ?? '2026-03-03 00:00:00.000Z',
  };
}

// One existing episode: child A, parent 1, 3–5 Mar 2026.
const existingA = entry({ id: 'e1', childId: 'childA', startDate: '2026-03-03', endDate: '2026-03-05' });

describe('findOverlap — same child, any parent, self-excluding (LOG-09 / D-24)', () => {
  it('returns the clash when the ranges share one calendar day', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-05', endDate: '2026-03-07' },
        [existingA],
      ),
    ).toBe(existingA);
  });

  it('returns null for an adjacent range with no shared day', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-01', endDate: '2026-03-02' },
        [existingA],
      ),
    ).toBeNull();
  });

  it('returns the clash for a fully-contained candidate', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-04', endDate: '2026-03-04' },
        [existingA],
      ),
    ).toBe(existingA);
  });

  it('returns the clash for a fully-containing candidate', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-01', endDate: '2026-03-31' },
        [existingA],
      ),
    ).toBe(existingA);
  });

  it('returns null for a different child on the same dates', () => {
    expect(
      findOverlap(
        { childId: 'childB', startDate: '2026-03-03', endDate: '2026-03-05' },
        [existingA],
      ),
    ).toBeNull();
  });

  it('warns for the same child under a different parent (D-24)', () => {
    const candidate = { childId: 'childA', startDate: '2026-03-04', endDate: '2026-03-04' };
    // the candidate carries no parent — overlap is parent-agnostic
    expect(findOverlap(candidate, [existingA])).toBe(existingA);
  });

  it('skips the episode being edited by id (an edit does not clash with itself)', () => {
    expect(
      findOverlap(
        { id: 'e1', childId: 'childA', startDate: '2026-03-03', endDate: '2026-03-05' },
        [existingA],
      ),
    ).toBeNull();
  });

  it('returns null for an empty existing list', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-03', endDate: '2026-03-05' },
        [],
      ),
    ).toBeNull();
  });

  it('a create (no id) never accidentally skips a real clash', () => {
    expect(
      findOverlap(
        { childId: 'childA', startDate: '2026-03-05', endDate: '2026-03-06' },
        [existingA],
      ),
    ).toBe(existingA);
  });

  it('returns the EXISTING entry (so the dialog can name its parent), not the candidate', () => {
    const hit = findOverlap(
      { childId: 'childA', startDate: '2026-03-05', endDate: '2026-03-07' },
      [existingA],
    );
    expect(hit?.id).toBe('e1');
    expect(hit?.parentId).toBe('parent1');
  });

  it('returns the first clashing entry when several overlap', () => {
    const later = entry({ id: 'e2', childId: 'childA', startDate: '2026-03-04', endDate: '2026-03-06' });
    const hit = findOverlap(
      { childId: 'childA', startDate: '2026-03-04', endDate: '2026-03-04' },
      [existingA, later],
    );
    expect(hit).toBe(existingA);
  });
});
