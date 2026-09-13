// Source-scan regression guard: every mutation-triggering control gated by
// the offline mutation gate (PWA-03) must reference both `useOnlineStatus`
// and `OFFLINE_GATE_COPY` in its own file. A newly added mutation surface
// (a new save/edit/archive-style control) must be added to GATED_FILES below
// — this guard fails `npm test` otherwise, so a screen can never ship a
// mutation control that silently skips the gate. It also proves the gate
// sentence itself has exactly one definition site (src/lib/offlineCopy.ts),
// so no screen can drift its own wording (mirrors src/guards/entriesApiSurface.test.ts's
// source-scan style and src/guards/noLimitLiterals.test.ts's stripComments helper).
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(import.meta.dirname, '..');

// Extend this array whenever a new mutation-triggering control is introduced
// anywhere in the app — that is the entire maintenance contract of this file.
export const GATED_FILES = [
  'routes/Log.tsx',
  'components/StatusSheet.tsx',
  'routes/Children.tsx',
  'routes/Settings.tsx',
] as const;

const OFFLINE_COPY_FILE = path.join(SRC_ROOT, 'lib', 'offlineCopy.ts');
const GATE_SENTENCE = "You're offline — connect to make changes.";

// Same comment-stripping shape the sibling guards use, so a mention only in a
// doc-comment does not satisfy — or trip — an assertion.
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
}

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

function countOccurrences(code: string, literal: string): number {
  return code.split(literal).length - 1;
}

describe('offline mutation gate (PWA-03) — every gated surface references the shared hook and copy', () => {
  for (const relPath of GATED_FILES) {
    it(`${relPath} references both useOnlineStatus and OFFLINE_GATE_COPY`, () => {
      const code = stripComments(fs.readFileSync(path.join(SRC_ROOT, relPath), 'utf8'));
      expect(code).toMatch(/useOnlineStatus/);
      expect(code).toMatch(/OFFLINE_GATE_COPY/);
    });
  }

  it('the gate sentence has exactly one definition site: src/lib/offlineCopy.ts', () => {
    const offlineCopySource = stripComments(fs.readFileSync(OFFLINE_COPY_FILE, 'utf8'));
    expect(countOccurrences(offlineCopySource, GATE_SENTENCE)).toBe(1);

    for (const file of listSourceFiles(SRC_ROOT)) {
      if (file === OFFLINE_COPY_FILE) continue;
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      expect(countOccurrences(code, GATE_SENTENCE)).toBe(0);
    }
  });
});
