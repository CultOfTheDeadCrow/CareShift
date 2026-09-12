// Source-scan regression guard: the config API layer (src/api/config.ts) may
// only touch the `year_configs` and `parents` collections, and must expose NO
// delete call (T-03-01, D-15). `year_configs.deleteRule` is deliberately
// withheld so a year's limits can never be removed from the app (ASVS V4) —
// this guard is the compile-time complement to that server-side rule.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const CONFIG_API = path.resolve(import.meta.dirname, '..', 'api', 'config.ts');

// Same comment-stripping shape the sibling guards use (entriesApiSurface,
// childrenApiSurface, noLimitLiterals) so a delete call named only in a
// doc-comment does not trip the guard.
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '') // block comments (incl. JSDoc)
    .replace(/\/\/.*$/gm, ''); // line comments
}

const DELETE_CALL = /\.delete\s*\(/;
const COLLECTION_LITERAL = /collection\(\s*['"`]([^'"`]+)['"`]\s*\)/g;
const ALLOWED_COLLECTIONS = new Set(['year_configs', 'parents']);

const code = stripComments(fs.readFileSync(CONFIG_API, 'utf8'));

describe('the config API layer touches only year_configs/parents and never deletes (T-03-01, D-15)', () => {
  it('contains no `.delete(` call', () => {
    expect(DELETE_CALL.test(code)).toBe(false);
  });

  it('references no collection other than year_configs or parents', () => {
    const offenders: string[] = [];
    for (const match of code.matchAll(COLLECTION_LITERAL)) {
      if (!ALLOWED_COLLECTIONS.has(match[1])) offenders.push(match[1]);
    }
    expect(offenders).toEqual([]);
  });

  it('detection patterns actually match a synthetic delete call and an offending collection (canary)', () => {
    const synthetic = `export async function wipeYear(id) {
      return pb.collection('year_configs').delete(id);
    }
    export async function readOther() {
      return pb.collection('children').getFullList();
    }`;
    expect(DELETE_CALL.test(synthetic)).toBe(true);
    const names = [...synthetic.matchAll(COLLECTION_LITERAL)].map((m) => m[1]);
    expect(names).toContain('children');
  });
});
