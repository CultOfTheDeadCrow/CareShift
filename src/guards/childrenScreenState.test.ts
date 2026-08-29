// Source-scan regression guard for the Children screen's state wiring.
//
// This is a guard on WIRING, not a proof of rendered behaviour: this repo has
// no React component-test harness (@testing-library/react is deliberately not a
// dependency — see the plan's <environment>), so the behavioural rules live in
// the pure `src/lib/childrenViewState.ts` unit tests, and this file only checks
// that `src/routes/Children.tsx` actually calls into them and resets its
// mutation error state.
//
// Comments are stripped before matching (same approach as migrationRules.test.ts)
// so a comment mentioning `childrenView(` or `.reset()` can never satisfy an
// assertion.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const CHILDREN_TSX = path.resolve(
  import.meta.dirname,
  '..',
  'routes',
  'Children.tsx',
);

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

const code = stripComments(fs.readFileSync(CHILDREN_TSX, 'utf8'));

describe('Children.tsx state wiring (WR-01, WR-03)', () => {
  it('derives its render branches from childrenView()', () => {
    expect(/\bchildrenView\s*\(/.test(code)).toBe(true);
  });

  it.each(['add', 'edit', 'archive', 'restore'])(
    'resets the %s mutation error state (WR-03)',
    (mutation) => {
      expect(new RegExp(`\\b${mutation}\\.reset\\s*\\(\\s*\\)`).test(code)).toBe(true);
    },
  );
});
