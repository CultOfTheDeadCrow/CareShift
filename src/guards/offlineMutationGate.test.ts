// Source-scan regression guard: every mutation-triggering control gated by
// the offline mutation gate (PWA-03) must reference both `useOnlineStatus`
// and `OFFLINE_GATE_COPY` in its own file. A newly added mutation surface
// (a new save/edit/archive-style control) must be added to GATED_FILES below
// — this guard fails `npm test` otherwise, so a screen can never ship a
// mutation control that silently skips the gate. It also proves the gate
// sentence itself has exactly one definition site (src/lib/offlineCopy.ts),
// so no screen can drift its own wording (mirrors src/guards/entriesApiSurface.test.ts's
// source-scan style and src/guards/noLimitLiterals.test.ts's stripComments helper).
//
// CR-01 (04-REVIEW.md): the file-presence checks above are satisfied the
// moment ANY control in a gated file references the hook/copy — so a file
// with one gated control and several ungated ones (Log.tsx's EntryForm submit
// gated, but its delete/overlap/over-limit confirm Dialogs were not) passed
// this guard while still shipping a real gap. The `per-control coverage`
// describe block below closes that hole: it parses every `<Dialog>` element
// in every non-test source file, resolves whether its `onConfirm` handler
// (directly, or transitively through same-file helper functions) ever calls
// `.mutate(`, and — if so — requires that same JSX element to carry a
// `confirmDisabled` attribute. Two self-tests prove the detector itself is
// not vacuous (IN-01's exact concern about the original guard).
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

// ---------------------------------------------------------------------------
// Per-control coverage (CR-01 / IN-01 regression guard)
// ---------------------------------------------------------------------------

/**
 * Extracts the body (the text between the outermost `{` and `}`) of a
 * top-level `function name(...) { ... }` declaration or a
 * `const name = (...) => { ... }` / `const name = function (...) { ... }`
 * assignment found anywhere in `code`. Returns `''` if `name` is not defined
 * in this file (e.g. an imported helper, a setState call, or a bare
 * expression) — callers treat that as "does not call `.mutate(`".
 */
function extractFunctionBody(code: string, name: string): string {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`function\\s+${escaped}\\s*\\([^)]*\\)[^{]*\\{`),
    new RegExp(`const\\s+${escaped}\\s*=\\s*function[^(]*\\([^)]*\\)[^{]*\\{`),
    new RegExp(`const\\s+${escaped}\\s*=\\s*\\([^)]*\\)\\s*(?::[^={]+)?=>\\s*\\{`),
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(code);
    if (!match) continue;

    const braceStart = match.index + match[0].length - 1; // index of the opening '{'
    let depth = 0;
    for (let i = braceStart; i < code.length; i++) {
      if (code[i] === '{') depth++;
      else if (code[i] === '}') {
        depth--;
        if (depth === 0) return code.slice(braceStart + 1, i);
      }
    }
  }
  return '';
}

/**
 * Whether calling `name` (a same-file function) ever reaches a `.mutate(`
 * call, following bare-identifier function calls inside its body up to
 * `depth` hops. This is what lets the scanner see through helper chains like
 * Log.tsx's `confirmOverlap` -> `runOverLimitGateThenMutate` -> `runMutation`
 * -> `add.mutate(...)`, not just a direct `onConfirm={() => x.mutate()}`.
 */
function bodyCallsMutate(
  code: string,
  name: string,
  depth: number,
  visited: Set<string>,
): boolean {
  if (depth < 0 || visited.has(name)) return false;
  visited.add(name);

  const body = extractFunctionBody(code, name);
  if (!body) return false;
  if (/\.mutate\s*\(/.test(body)) return true;

  const called = new Set<string>();
  const callRegex = /\b([a-zA-Z_$][\w$]*)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = callRegex.exec(body))) {
    if (match[1] !== name) called.add(match[1]);
  }

  for (const next of called) {
    if (bodyCallsMutate(code, next, depth - 1, visited)) return true;
  }
  return false;
}

const DIALOG_BLOCK = /<Dialog\b[\s\S]*?<\/Dialog>/g;
const ONCONFIRM_ATTR = /onConfirm=\{([^}]*)\}/;
const CONFIRM_DISABLED_ATTR = /\bconfirmDisabled\b/;

interface UngatedDialog {
  onConfirmExpr: string;
}

/**
 * Scans `code` for every `<Dialog>...</Dialog>` block whose `onConfirm`
 * handler fires a real mutation (directly, via an inline `.mutate(` call, or
 * transitively through same-file helper functions) but does not carry a
 * `confirmDisabled` attribute — the exact CR-01 shape (a mutation-firing
 * confirm action reachable while offline, with no gate).
 */
function findUngatedMutationDialogs(code: string): UngatedDialog[] {
  const stripped = stripComments(code);
  const results: UngatedDialog[] = [];

  let block: RegExpExecArray | null;
  DIALOG_BLOCK.lastIndex = 0;
  while ((block = DIALOG_BLOCK.exec(stripped))) {
    const jsx = block[0];
    const onConfirmMatch = ONCONFIRM_ATTR.exec(jsx);
    if (!onConfirmMatch) continue;

    const expr = onConfirmMatch[1].trim();
    const isBareIdentifier = /^[a-zA-Z_$][\w$]*$/.test(expr);
    const firesMutation = /\.mutate\s*\(/.test(expr)
      || (isBareIdentifier && bodyCallsMutate(stripped, expr, 5, new Set()));

    if (firesMutation && !CONFIRM_DISABLED_ATTR.test(jsx)) {
      results.push({ onConfirmExpr: expr });
    }
  }

  return results;
}

describe('per-control coverage: every mutation-firing Dialog sets confirmDisabled (CR-01 regression guard)', () => {
  const tsxFiles = listSourceFiles(SRC_ROOT).filter((file) => file.endsWith('.tsx'));

  for (const file of tsxFiles) {
    const relPath = path.relative(SRC_ROOT, file);
    it(`${relPath}: no mutation-firing Dialog is missing confirmDisabled`, () => {
      const code = fs.readFileSync(file, 'utf8');
      const ungated = findUngatedMutationDialogs(code);
      expect(
        ungated,
        ungated
          .map((u) => `onConfirm={${u.onConfirmExpr}} fires a mutation with no confirmDisabled`)
          .join('; '),
      ).toEqual([]);
    });
  }

  // Two self-tests proving the scanner itself is not vacuous — IN-01's exact
  // complaint about the original file-presence-only guard.
  it('self-test: detects an ungated mutation-firing Dialog', () => {
    const vulnerable = `
      function confirmDelete() {
        remove.mutate(id);
      }
      <Dialog
        open={deleteOpen}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      >
        Body
      </Dialog>
    `;
    expect(findUngatedMutationDialogs(vulnerable)).toEqual([{ onConfirmExpr: 'confirmDelete' }]);
  });

  it('self-test: does not flag a Dialog that carries confirmDisabled', () => {
    const gated = `
      function confirmDelete() {
        remove.mutate(id);
      }
      <Dialog
        open={deleteOpen}
        confirmDisabled={!online}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      >
        Body
      </Dialog>
    `;
    expect(findUngatedMutationDialogs(gated)).toEqual([]);
  });

  it('self-test: follows a multi-hop helper chain to find a transitive .mutate( call', () => {
    const vulnerable = `
      function runMutation(values) {
        add.mutate(values);
      }
      function runOverLimitGateThenMutate(values) {
        runMutation(values);
      }
      function confirmOverlap() {
        runOverLimitGateThenMutate(pendingValues);
      }
      <Dialog
        open={overlapHit !== null}
        onConfirm={confirmOverlap}
        onCancel={closeOverlap}
      >
        Body
      </Dialog>
    `;
    expect(findUngatedMutationDialogs(vulnerable)).toEqual([{ onConfirmExpr: 'confirmOverlap' }]);
  });

  it('self-test: does not flag a Dialog whose handler never reaches .mutate(', () => {
    const benign = `
      function handleSignOut() {
        logout();
        navigate('/login');
      }
      <Dialog
        open={confirmOpen}
        onConfirm={handleSignOut}
        onCancel={closeDialog}
      >
        Body
      </Dialog>
    `;
    expect(findUngatedMutationDialogs(benign)).toEqual([]);
  });
});
