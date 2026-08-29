// Source-scan regression guard: the children API layer (src/api/children.ts)
// must expose NO delete call (T-01-18, security-audit warning 1).
//
// D-16: removing a child is a soft archive (write `archived_at`), never a row
// delete — the record and its future sick-day history are preserved. The
// server enforces this with `deleteRule = null` on the `children` collection,
// but that is a runtime control on one instance. This guard is the
// compile-time complement: a `deleteChild()` (or any `.delete(` on the
// children collection) added to the client layer later must fail `npm test`,
// not rely solely on the server rejecting it at runtime.
//
// It complements, does not replace, the server-side `deleteRule = null`.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const CHILDREN_API = path.resolve(import.meta.dirname, '..', 'api', 'children.ts');

// Same comment-stripping shape the sibling guards use (migrationRules,
// noThirdPartyAssets, noLimitLiterals) so a delete call named only in a
// doc-comment does not trip the guard.
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '') // block comments (incl. JSDoc)
    .replace(/\/\/.*$/gm, ''); // line comments
}

// Detection patterns, exercised against a synthetic string below so a regex
// drift is caught by this file's own suite.
const DELETE_CALL = /\.delete\s*\(/;
const COLLECTION_DELETE = /collection\(\s*['"`]children['"`]\s*\)\s*\.\s*delete/;

describe('the children API layer exposes no delete call (T-01-18)', () => {
  const code = stripComments(fs.readFileSync(CHILDREN_API, 'utf8'));

  it('contains no `.delete(` call', () => {
    expect(DELETE_CALL.test(code)).toBe(false);
  });

  it('contains no `collection("children").delete` pattern', () => {
    expect(COLLECTION_DELETE.test(code)).toBe(false);
  });

  it('detection patterns actually match a delete call (canary)', () => {
    const synthetic = `export async function deleteChild(id) {
      return pb.collection('children').delete(id);
    }`;
    expect(DELETE_CALL.test(synthetic)).toBe(true);
    expect(COLLECTION_DELETE.test(synthetic)).toBe(true);
  });
});
