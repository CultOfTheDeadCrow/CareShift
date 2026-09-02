// Source-scan regression guard: the entries API layer (src/api/entries.ts) is
// the ONE api module that is *allowed* to call `.delete(` — episodes are
// hard-deleted (LOG-07 / D-22). This is the inverse of childrenApiSurface.test.ts
// (which forbids delete on children). The risk it fences is scope creep: a
// future edit adding `pb.collection('children').delete(...)` — or a delete
// against any collection other than `entries` — must fail `npm test`.
//
// It complements the server-side rules: `entries.deleteRule` is granted only to
// the authenticated household, and every other collection keeps `deleteRule:
// null`.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ENTRIES_API = path.resolve(import.meta.dirname, '..', 'api', 'entries.ts');

// Same comment-stripping shape the sibling guards use, so a delete call named
// only in a doc-comment does not satisfy — or trip — an assertion.
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

const DELETE_CALL = /\.delete\s*\(/;
// A `pb.collection('<name>')` reference with an INLINE string literal. The file
// is expected to route everything through the `COLLECTION` const, so the only
// literal that may appear is 'entries' itself.
const COLLECTION_LITERAL = /collection\(\s*['"`]([^'"`]+)['"`]\s*\)/g;

const code = stripComments(fs.readFileSync(ENTRIES_API, 'utf8'));

describe('the entries API layer owns a delete call, scoped to entries only', () => {
  it('contains a `.delete(` call (episodes are hard-deleted — LOG-07)', () => {
    expect(DELETE_CALL.test(code)).toBe(true);
  });

  it('binds the collection name to `entries` in one place', () => {
    expect(/const COLLECTION\s*=\s*['"`]entries['"`]/.test(code)).toBe(true);
  });

  it('never references any collection by an inline name other than `entries`', () => {
    const offenders: string[] = [];
    for (const match of code.matchAll(COLLECTION_LITERAL)) {
      if (match[1] !== 'entries') offenders.push(match[1]);
    }
    expect(offenders).toEqual([]);
  });

  it('detection patterns actually match a synthetic delete call (canary)', () => {
    const synthetic = `export async function deleteChild(id) {
      return pb.collection('children').delete(id);
    }`;
    expect(DELETE_CALL.test(synthetic)).toBe(true);
    const names = [...synthetic.matchAll(COLLECTION_LITERAL)].map((m) => m[1]);
    expect(names).toContain('children');
  });
});
