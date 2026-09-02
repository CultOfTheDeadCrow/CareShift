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
  it('finds the Phase 1 collection migrations plus the Phase 2 entries migration', () => {
    const names = collectionCreatingMigrations().map((e) => e.file);
    expect(names).toEqual(
      expect.arrayContaining([
        '1756400100_create_children.js',
        '1756400200_create_parents.js',
        '1756400300_create_year_configs.js',
        '1756400900_create_entries.js',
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

// ---------------------------------------------------------------------------
// The built-in `users` auth collection is the real authentication boundary
// (WR-06). The guard above cannot see it: `users` ships inside PocketBase and
// is never constructed with `new Collection(...)`, so `1756400100_create_*`
// filtering excludes it. CR-01 — open self-registration on `users` — lived in
// exactly that blind spot.
//
// These assertions scan every migration that LOOKS THE `users` COLLECTION UP
// and prove, in source, that self-registration is closed (`createRule = null`)
// and that no later migration re-opens it.
//
// What this proves: the migration source closes registration and keeps it
// closed. What it does NOT prove: that a given running server has the
// migration applied — that is what `scripts/verify-auth-lock.sh` is for.
// ---------------------------------------------------------------------------
describe('the users auth collection is locked against self-registration (WR-06)', () => {
  // A migration is "users-touching" only when it calls
  // `findCollectionByNameOrId('users')` — the exact lookup form. The
  // rule-pinning migration (1756400700) mentions the word "users" inside a
  // rule STRING but never looks the collection up, so it is correctly excluded.
  function usersTouchingMigrations(): { file: string; code: string }[] {
    return fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith('.js'))
      .map((name) => ({
        file: name,
        code: stripComments(fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8')),
      }))
      .filter((entry) =>
        /findCollectionByNameOrId\(\s*['"`]users['"`]\s*\)/.test(entry.code),
      );
  }

  const assignsNull = (code: string, key: string) =>
    new RegExp(`\\b${key}\\s*=\\s*null\\b`).test(code);
  const assignsCreateRule = (code: string) => /\bcreateRule\s*=/.test(code);

  it('detects at least one migration that looks up the users collection', () => {
    // Canary: the token-duration migration already matches today, so this
    // passes from the start. If it ever fails, the detection regex has drifted.
    expect(usersTouchingMigrations().length).toBeGreaterThan(0);
  });

  it('has a migration that sets createRule to null on users (WR-06)', () => {
    const closers = usersTouchingMigrations().filter((m) => assignsNull(m.code, 'createRule'));
    expect(closers.length).toBeGreaterThan(0);
  });

  it('has a migration that sets listRule and manageRule to null on users', () => {
    const set = usersTouchingMigrations();
    expect(set.some((m) => assignsNull(m.code, 'listRule'))).toBe(true);
    expect(set.some((m) => assignsNull(m.code, 'manageRule'))).toBe(true);
  });

  it('has no migration that re-opens createRule after the lock (anti-reopen)', () => {
    const set = usersTouchingMigrations();
    // "the lock" = any users-touching migration that sets createRule to null
    // somewhere (its own down-branch restoring the PB default is tolerated).
    const nonLock = set.filter((m) => !assignsNull(m.code, 'createRule'));
    const offenders = nonLock.filter((m) => assignsCreateRule(m.code)).map((m) => m.file);
    expect(offenders).toEqual([]);
  });
});
