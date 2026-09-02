import { afterEach, describe, expect, it, vi } from 'vitest';

import { getLastUsed, setLastUsed } from './prefs';

/** A Map-backed fake Storage — no real browser dependency. */
function makeStorage(seed: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(seed));
  return {
    getItem: (key: string) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key: string, value: string) => {
      map.set(key, String(value));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
    key: () => null,
    get length() {
      return map.size;
    },
  } as Storage;
}

const throwingGetter = {
  getItem: () => {
    throw new Error('SecurityError: storage disabled');
  },
  setItem: () => {},
} as unknown as Storage;

const throwingSetter = {
  getItem: () => null,
  setItem: () => {
    throw new Error('QuotaExceededError');
  },
} as unknown as Storage;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getLastUsed / setLastUsed', () => {
  it('returns both fields as null when nothing is stored', () => {
    vi.stubGlobal('localStorage', makeStorage());
    expect(getLastUsed()).toEqual({ childId: null, parentId: null });
  });

  it('returns the two ids after setLastUsed stored them', () => {
    vi.stubGlobal('localStorage', makeStorage());
    setLastUsed('child_1', 'parent_1');
    expect(getLastUsed()).toEqual({ childId: 'child_1', parentId: 'parent_1' });
  });

  it('returns nulls rather than throwing when the storage getter throws (Safari private mode)', () => {
    vi.stubGlobal('localStorage', throwingGetter);
    expect(() => getLastUsed()).not.toThrow();
    expect(getLastUsed()).toEqual({ childId: null, parentId: null });
  });

  it('setLastUsed is a silent no-op rather than throwing when the storage setter throws', () => {
    vi.stubGlobal('localStorage', throwingSetter);
    expect(() => setLastUsed('child_1', 'parent_1')).not.toThrow();
  });

  it('returns nulls when the stored value is not a usable string', () => {
    vi.stubGlobal(
      'localStorage',
      makeStorage({ 'careshift.lastChildId': '', 'careshift.lastParentId': '' }),
    );
    expect(getLastUsed()).toEqual({ childId: null, parentId: null });
  });

  it('never throws under any input', () => {
    vi.stubGlobal('localStorage', makeStorage());
    expect(() => setLastUsed('', '')).not.toThrow();
    expect(() => getLastUsed()).not.toThrow();
    vi.unstubAllGlobals();
    vi.stubGlobal('localStorage', undefined);
    expect(() => getLastUsed()).not.toThrow();
    expect(() => setLastUsed('c', 'p')).not.toThrow();
  });
});
