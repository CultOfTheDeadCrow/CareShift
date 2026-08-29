import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { childInput, childPatch, CHILD_NAME_MAX } from './child';

describe('childInput — name', () => {
  it('rejects an empty name', () => {
    expect(childInput.safeParse({ name: '' }).success).toBe(false);
  });

  it('rejects a whitespace-only name', () => {
    expect(childInput.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('trims surrounding whitespace on a valid name', () => {
    const parsed = childInput.parse({ name: '  Mia  ' });
    expect(parsed.name).toBe('Mia');
  });

  it('rejects a name longer than the column bound', () => {
    expect(childInput.safeParse({ name: 'x'.repeat(CHILD_NAME_MAX + 1) }).success).toBe(false);
  });

  it('accepts a name exactly at the bound', () => {
    expect(childInput.safeParse({ name: 'x'.repeat(CHILD_NAME_MAX) }).success).toBe(true);
  });

  it('accepts a non-ASCII name and returns it unchanged', () => {
    const parsed = childInput.parse({ name: 'Æsop 日本語 Ünïcode' });
    expect(parsed.name).toBe('Æsop 日本語 Ünïcode');
  });
});

describe('childInput — birthDate', () => {
  it('normalises an omitted birthdate to null', () => {
    expect(childInput.parse({ name: 'Mia' }).birthDate).toBeNull();
  });

  it('normalises an explicit null birthdate to null', () => {
    expect(childInput.parse({ name: 'Mia', birthDate: null }).birthDate).toBeNull();
  });

  it('normalises an empty-string birthdate to null (never "")', () => {
    expect(childInput.parse({ name: 'Mia', birthDate: '' }).birthDate).toBeNull();
  });

  it('accepts a real calendar date', () => {
    expect(childInput.parse({ name: 'Mia', birthDate: '2019-04-25' }).birthDate).toBe('2019-04-25');
  });

  it('rejects a date that is not a real calendar date', () => {
    expect(childInput.safeParse({ name: 'Mia', birthDate: '2025-02-29' }).success).toBe(false);
  });

  it('rejects a birthdate carrying a time component', () => {
    expect(
      childInput.safeParse({ name: 'Mia', birthDate: '2019-04-25T00:00:00Z' }).success,
    ).toBe(false);
  });
});

describe('childPatch', () => {
  it('accepts an empty patch', () => {
    expect(childPatch.parse({})).toEqual({});
  });

  it('rejects clearing the name to empty', () => {
    expect(childPatch.safeParse({ name: '' }).success).toBe(false);
  });

  it('keeps an explicit null birthDate (clear) distinct from an absent one', () => {
    expect(childPatch.parse({ birthDate: null })).toEqual({ birthDate: null });
    expect(childPatch.parse({})).toEqual({});
  });

  it('trims a patched name', () => {
    expect(childPatch.parse({ name: '  Noah ' })).toEqual({ name: 'Noah' });
  });
});

describe('name bound agrees with the migration column bound', () => {
  it('CHILD_NAME_MAX equals the max declared in 1756400100_create_children.js', () => {
    const migration = fs.readFileSync(
      path.resolve(import.meta.dirname, '..', '..', 'pb_migrations', '1756400100_create_children.js'),
      'utf8',
    );
    const match = /name:\s*'name'[^}]*\bmax:\s*(\d+)/.exec(migration);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(CHILD_NAME_MAX);
  });
});
