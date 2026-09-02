// Per-device "last-used child / parent" convenience cache for quick-log
// (LOG-10 / D-14). Lives in the platform/ seam because it is the only code in
// the app that touches browser storage — PROJECT.md isolates browser-only APIs
// here so a Capacitor wrapper (or a private-mode browser) has one place to
// adapt.
//
// These two keys are the ONLY client-side state Phase 2 introduces. They hold
// PocketBase record ids only — never a child's or parent's name, never a date,
// never any health value. The cache is never authoritative: every read is
// validated against the loaded lists before it pre-selects anything, and a
// storage failure degrades to "nothing cached" rather than surfacing. A future
// "sign out clears local data" task MUST also clear both keys.

const CHILD_KEY = 'careshift.lastChildId';
const PARENT_KEY = 'careshift.lastParentId';

export interface LastUsed {
  childId: string | null;
  parentId: string | null;
}

function readKey(key: string): string | null {
  try {
    const value = globalThis.localStorage?.getItem(key);
    return typeof value === 'string' && value.length > 0 ? value : null;
  } catch {
    // Safari private mode and storage-disabled browsers throw on access.
    return null;
  }
}

/** The last-used child and parent ids, or null for either when nothing usable
 *  is cached. Never throws. */
export function getLastUsed(): LastUsed {
  return { childId: readKey(CHILD_KEY), parentId: readKey(PARENT_KEY) };
}

/** Record the child and parent that were just saved. A silent no-op if storage
 *  is unavailable or throws — this cache is a convenience, never a source of
 *  truth (D-14). Never throws. */
export function setLastUsed(childId: string, parentId: string): void {
  try {
    globalThis.localStorage?.setItem(CHILD_KEY, childId);
    globalThis.localStorage?.setItem(PARENT_KEY, parentId);
  } catch {
    // ignore — the parent never sees a cache-write failure
  }
}
