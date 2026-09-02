import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { ENTRY_COMMENT_MAX, entryInput, entryPatch } from './entry';

const valid = {
  childId: 'child000000001',
  parentId: 'parent000000001',
  startDate: '2026-03-04',
  endDate: '2026-03-06',
};

describe('entryInput', () => {
  it('parses a well-formed input', () => {
    const parsed = entryInput.parse(valid);
    expect(parsed.startDate).toBe('2026-03-04');
    expect(parsed.endDate).toBe('2026-03-06');
  });

  it('requires a non-empty child and parent id', () => {
    expect(entryInput.safeParse({ ...valid, childId: '' }).success).toBe(false);
    expect(entryInput.safeParse({ ...valid, parentId: '' }).success).toBe(false);
  });

  it('rejects an out-of-enum note or submission status', () => {
    expect(entryInput.safeParse({ ...valid, noteStatus: 'maybe' }).success).toBe(false);
    expect(
      entryInput.safeParse({ ...valid, submissionStatus: 'filed' }).success,
    ).toBe(false);
  });

  it('accepts the three legal values for each status enum', () => {
    for (const noteStatus of ['not_needed', 'pending', 'received']) {
      expect(entryInput.safeParse({ ...valid, noteStatus }).success).toBe(true);
    }
    for (const submissionStatus of ['not_submitted', 'submitted', 'reimbursed']) {
      expect(entryInput.safeParse({ ...valid, submissionStatus }).success).toBe(true);
    }
  });

  it('rejects a start date that is not a real calendar date', () => {
    expect(entryInput.safeParse({ ...valid, startDate: '2026-02-29' }).success).toBe(
      false,
    );
  });

  it('rejects a date carrying a time component', () => {
    expect(
      entryInput.safeParse({ ...valid, startDate: '2026-03-04T00:00:00Z' }).success,
    ).toBe(false);
  });

  it('normalises an empty-string or null end date to undefined (mirror-start)', () => {
    expect(entryInput.parse({ ...valid, endDate: '' }).endDate).toBeUndefined();
    expect(entryInput.parse({ ...valid, endDate: null }).endDate).toBeUndefined();
    expect(entryInput.parse({ childId: 'c1', parentId: 'p1', startDate: '2026-03-04' }).endDate).toBeUndefined();
  });

  it('rejects a comment longer than the schema bound', () => {
    expect(
      entryInput.safeParse({ ...valid, comment: 'x'.repeat(ENTRY_COMMENT_MAX + 1) })
        .success,
    ).toBe(false);
  });

  it('accepts a comment exactly at the bound and trims it', () => {
    expect(
      entryInput.safeParse({ ...valid, comment: 'x'.repeat(ENTRY_COMMENT_MAX) }).success,
    ).toBe(true);
    expect(entryInput.parse({ ...valid, comment: '  note  ' }).comment).toBe('note');
  });
});

describe('entryPatch', () => {
  it('accepts an empty patch', () => {
    expect(entryPatch.parse({})).toEqual({});
  });

  it('accepts a status-only patch', () => {
    expect(entryPatch.parse({ noteStatus: 'received' })).toEqual({
      noteStatus: 'received',
    });
  });

  it('clears the comment when passed an empty string', () => {
    expect(entryPatch.parse({ comment: '' })).toEqual({ comment: null });
  });
});

describe('comment bound agrees with the migration column bound', () => {
  it('ENTRY_COMMENT_MAX equals the comment max in 1756400900_create_entries.js', () => {
    const migration = fs.readFileSync(
      path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'pb_migrations',
        '1756400900_create_entries.js',
      ),
      'utf8',
    );
    const match = /name:\s*'comment'[^}]*\bmax:\s*(\d+)/.exec(migration);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(ENTRY_COMMENT_MAX);
  });
});
