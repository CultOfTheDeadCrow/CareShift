// Source-scan test asserting no bare quota-limit numeric literal appears
// under src/ (D-14). The per-child limit (15) and per-parent cap (35) live
// only in the `year_configs` rows plan 01-03 seeds — a literal in code
// silently rewrites what a past-year overview shows once the limits change
// (they already have, and revert again in 2027).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(import.meta.dirname, '..');

// The exact numeric literals that must never appear as bare numbers in
// application source. Matched as a standalone number (word-boundary'd) so
// "2015" or "135" don't false-positive, and comments are stripped first so a
// literal named *in prose* (like the one in this file's own header comment
// above) doesn't trip its own guard.
const FORBIDDEN_LITERALS = [15, 35];

function listSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '') // block comments
    .replace(/\/\/.*$/gm, ''); // line comments
}

describe('no bare quota-limit literals under src/ (D-14)', () => {
  it('contains no bare 15 or 35 numeric literal in any non-test file', () => {
    const offenders: string[] = [];

    for (const file of listSourceFiles(SRC_ROOT)) {
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      for (const literal of FORBIDDEN_LITERALS) {
        const re = new RegExp(`(?<![\\w.])${literal}(?![\\w.])`, 'g');
        if (re.test(code)) {
          offenders.push(`${path.relative(SRC_ROOT, file)} contains bare literal ${literal}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
