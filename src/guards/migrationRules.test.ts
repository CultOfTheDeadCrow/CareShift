// Source-scan guard: every collection-creating PocketBase migration must
// explicitly assign all five API rule keys (T-01-13).
//
// An unset rule inherits a default — and 01-RESEARCH.md's "Known Threat
// Patterns" table names "leaving a rule unset and assume the default" as the
// standard Tampering / Information-Disclosure route into a PocketBase backend.
// This test makes the omission impossible to merge rather than something to
// remember in review.
//
// "Collection-creating" = the file constructs `new Collection(...)`. The seed
// migrations and the users token-duration migration don't create a collection
// and are correctly out of scope.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '..', '..', 'pb_migrations');

const REQUIRED_RULE_KEYS = [
  'listRule',
  'viewRule',
  'createRule',
  'updateRule',
  'deleteRule',
];

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

function collectionCreatingMigrations(): { file: string; code: string }[] {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith('.js'))
    .map((name) => ({
      file: name,
      code: stripComments(fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8')),
    }))
    .filter((entry) => /new Collection\s*\(/.test(entry.code));
}

describe('every collection migration assigns all five API rules (T-01-13)', () => {
  it('finds at least the three Phase 1 collection migrations', () => {
    const names = collectionCreatingMigrations().map((e) => e.file);
    expect(names).toEqual(
      expect.arrayContaining([
        '1756400100_create_children.js',
        '1756400200_create_parents.js',
        '1756400300_create_year_configs.js',
      ]),
    );
  });

  it('leaves no rule key unset in any collection-creating migration', () => {
    const offenders: string[] = [];

    for (const { file, code } of collectionCreatingMigrations()) {
      for (const key of REQUIRED_RULE_KEYS) {
        // An explicit assignment looks like `listRule:` in the Collection
        // config object. A missing key means the rule falls back to a default.
        const assigned = new RegExp(`\\b${key}\\s*:`).test(code);
        if (!assigned) {
          offenders.push(`${file} does not explicitly set ${key}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
