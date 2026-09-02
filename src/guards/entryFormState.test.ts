// Source-scan regression guard for the sick-day entry form's state wiring.
//
// Like src/guards/childrenScreenState.test.ts, this is a guard on WIRING, not a
// proof of rendered behaviour: this repo has no React component-test harness
// (@testing-library/react is deliberately absent). The behavioural rules live in
// the pure unit tests for src/lib/entryDates.ts and src/lib/entryOverlap.ts;
// this file only checks that src/routes/Log.tsx and src/components/EntryForm.tsx
// actually call into them and reset their mutation error state — and that the
// overlap dialog's confirm is NOT destructive (LOG-09 is a warning, not a
// block).
//
// Comments are stripped before matching (same approach as migrationRules.test.ts)
// so a comment mentioning a checked symbol can never satisfy an assertion. Each
// detector has a canary case proving it still matches a synthetic snippet, so a
// regex drift fails loudly rather than silently passing.
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const LOG_TSX = path.resolve(import.meta.dirname, '..', 'routes', 'Log.tsx');
const ENTRY_FORM_TSX = path.resolve(
  import.meta.dirname,
  '..',
  'components',
  'EntryForm.tsx',
);

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
}

const logCode = stripComments(fs.readFileSync(LOG_TSX, 'utf8'));
const formCode = stripComments(fs.readFileSync(ENTRY_FORM_TSX, 'utf8'));
const combined = `${logCode}\n${formCode}`;

/** The JSX body of the first `<Dialog …>` block that mentions `needle`. */
function dialogBlockWith(code: string, needle: string): string | null {
  const parts = code.split('<Dialog');
  for (let i = 1; i < parts.length; i += 1) {
    const block = parts[i].split('</Dialog>')[0];
    if (block.includes(needle)) return block;
  }
  return null;
}

const VALIDATE_RE = /\bvalidateEntryDates\s*\(/;
const OVERLAP_RE = /\bfindOverlap\s*\(/;
const DESTRUCTIVE_RE = /destructive/;

describe('entry form state wiring (LOG-05, LOG-07, LOG-09)', () => {
  it('runs the date validator before handing the values upward', () => {
    expect(VALIDATE_RE.test(combined)).toBe(true);
  });

  it('runs the overlap predicate on the submit path', () => {
    expect(OVERLAP_RE.test(logCode)).toBe(true);
  });

  it.each(['add', 'edit', 'remove'])('resets the %s mutation', (mutation) => {
    expect(
      new RegExp(`\\b${mutation}\\.reset\\s*\\(\\s*\\)`).test(logCode),
    ).toBe(true);
  });

  it('does not give the overlap dialog confirm button the destructive variant', () => {
    const overlapBlock = dialogBlockWith(logCode, 'Save anyway');
    expect(overlapBlock).not.toBeNull();
    expect(DESTRUCTIVE_RE.test(overlapBlock as string)).toBe(false);
  });

  it('still gives the delete dialog confirm button the destructive variant', () => {
    const deleteBlock = dialogBlockWith(logCode, 'Delete this sick day?');
    expect(deleteBlock).not.toBeNull();
    expect(DESTRUCTIVE_RE.test(deleteBlock as string)).toBe(true);
  });
});

describe('detector canaries — a regex drift must fail loudly', () => {
  it('validateEntryDates detector matches a synthetic call', () => {
    expect(VALIDATE_RE.test('const e = validateEntryDates(a, b, opts);')).toBe(true);
  });

  it('findOverlap detector matches a synthetic call', () => {
    expect(OVERLAP_RE.test('const hit = findOverlap(candidate, list);')).toBe(true);
  });

  it('mutation-reset detector matches a synthetic call', () => {
    expect(/\bedit\.reset\s*\(\s*\)/.test('  edit.reset()')).toBe(true);
  });

  it('destructive-variant detector matches a synthetic prop', () => {
    expect(DESTRUCTIVE_RE.test('confirmVariant="destructive"')).toBe(true);
  });

  it('dialogBlockWith isolates the block that contains the needle', () => {
    const sample =
      '<Dialog confirmLabel="Save anyway">body</Dialog>' +
      '<Dialog confirmVariant="destructive">del</Dialog>';
    expect(dialogBlockWith(sample, 'Save anyway')).not.toContain('destructive');
    expect(dialogBlockWith(sample, 'del')).toContain('destructive');
  });
});
