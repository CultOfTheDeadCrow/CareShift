// Source-scan regression guard for the History screen's state wiring.
//
// Like src/guards/childrenScreenState.test.ts, this is a guard on WIRING, not a
// proof of rendered behaviour: this repo has no React component-test harness
// (@testing-library/react is deliberately absent). The behavioural rules live in
// the pure unit tests for src/lib/historyFilter.ts and src/lib/childrenViewState.ts;
// this file only checks that src/routes/History.tsx actually derives its render
// branches from the view helper, feeds the loaded list through the filter module,
// and renders both empty-state copy strings verbatim.
//
// Comments are stripped before matching (same approach as migrationRules.test.ts)
// so a comment mentioning a checked symbol can never satisfy an assertion. Each
// detector has a canary case proving it still matches a synthetic snippet.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const HISTORY_TSX = path.resolve(import.meta.dirname, '..', 'routes', 'History.tsx');

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

const code = stripComments(fs.readFileSync(HISTORY_TSX, 'utf8'));

const VIEW_RE = /\bchildrenView\s*\(/;
const FILTER_RE = /\bfilterEntries\s*\(/;
const YEAR_RE = /\byearOptions\s*\(/;
const NEVER_LOGGED = 'No sick days yet';
const NO_MATCH = 'No sick days match these filters.';
const SORT_RE = /\.sort\s*\(/;

describe('History.tsx state wiring (LOG-08, D-17, D-18)', () => {
  it('derives its render branches from childrenView()', () => {
    expect(VIEW_RE.test(code)).toBe(true);
  });

  it('feeds the loaded list through the pure filter module', () => {
    expect(FILTER_RE.test(code)).toBe(true);
  });

  it('builds the year select from yearOptions()', () => {
    expect(YEAR_RE.test(code)).toBe(true);
  });

  it('renders the never-logged empty-state copy verbatim', () => {
    expect(code.includes(NEVER_LOGGED)).toBe(true);
  });

  it('renders the filters-exclude-all empty-state copy verbatim', () => {
    expect(code.includes(NO_MATCH)).toBe(true);
  });

  it('never re-sorts the list on the client — the server sort is authoritative (D-17)', () => {
    expect(SORT_RE.test(code)).toBe(false);
  });

  it('renders exactly three <select> filter controls', () => {
    expect(code.match(/<select\b/g)?.length ?? 0).toBe(3);
  });
});

describe('detector canaries — a regex drift must fail loudly', () => {
  it('childrenView detector matches a synthetic call', () => {
    expect(VIEW_RE.test('const v = childrenView({ isPending });')).toBe(true);
  });

  it('filterEntries detector matches a synthetic call', () => {
    expect(FILTER_RE.test('const rows = filterEntries(all, filters);')).toBe(true);
  });

  it('yearOptions detector matches a synthetic call', () => {
    expect(YEAR_RE.test('const ys = yearOptions(rows, year);')).toBe(true);
  });

  it('sort detector matches a synthetic client re-sort', () => {
    expect(SORT_RE.test('rows.sort((a, b) => a.startDate < b.startDate ? 1 : -1)')).toBe(
      true,
    );
  });
});
