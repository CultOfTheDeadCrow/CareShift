import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { parentNameInput, PARENT_NAME_MAX } from './parent';

describe('parentNameInput', () => {
  it('trims surrounding whitespace on a valid name', () => {
    expect(parentNameInput.parse('  Anna  ')).toBe('Anna');
  });

  it('rejects an empty name', () => {
    const result = parentNameInput.safeParse('');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Enter a name.');
    }
  });

  it('rejects a whitespace-only name', () => {
    const result = parentNameInput.safeParse('   ');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Enter a name.');
    }
  });

  it('accepts a name exactly at the bound', () => {
    expect(parentNameInput.safeParse('x'.repeat(PARENT_NAME_MAX)).success).toBe(true);
  });

  it('rejects a name one character longer than the bound', () => {
    expect(parentNameInput.safeParse('x'.repeat(PARENT_NAME_MAX + 1)).success).toBe(false);
  });
});

describe('name bound agrees with the migration column bound', () => {
  it('PARENT_NAME_MAX equals the max declared in 1756400200_create_parents.js', () => {
    const migration = fs.readFileSync(
      path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'pb_migrations',
        '1756400200_create_parents.js',
      ),
      'utf8',
    );
    const match = /name:\s*'display_name'[^}]*\bmax:\s*(\d+)/.exec(migration);
    expect(match).not.toBeNull();
    expect(Number(match![1])).toBe(PARENT_NAME_MAX);
  });
});
