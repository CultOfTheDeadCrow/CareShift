// Unit tests for the IndexedDB-backed TanStack Query persister (PWA-02). The
// `idb-keyval` module is mocked so this test never touches a real IndexedDB
// implementation; the point is to prove the persister's round-trip shape and
// the two dehydration predicates (never persist a mutation, never persist the
// session query) rather than idb-keyval's own storage behavior.
import { describe, expect, it, vi } from 'vitest';

const store = new Map<string, unknown>();

vi.mock('idb-keyval', () => ({
  get: vi.fn((key: string) => Promise.resolve(store.get(key))),
  set: vi.fn((key: string, value: unknown) => {
    store.set(key, value);
    return Promise.resolve();
  }),
  del: vi.fn((key: string) => {
    store.delete(key);
    return Promise.resolve();
  }),
}));

import { get, set } from 'idb-keyval';
import { idbPersister, persistOptions } from './queryPersister';

describe('queryPersister (PWA-02)', () => {
  it('round-trips a dehydrated payload through persistClient/restoreClient via idb-keyval', async () => {
    const payload = {
      timestamp: Date.now(),
      buster: '',
      clientState: { queries: [], mutations: [] },
    };

    await persistOptions.persister.persistClient(payload);
    expect(set).toHaveBeenCalledWith('careshift-query-cache', JSON.stringify(payload));

    const restored = await persistOptions.persister.restoreClient();
    expect(get).toHaveBeenCalledWith('careshift-query-cache');
    expect(restored).toEqual(payload);
  });

  it('never dehydrates a mutation — offline is read-only', () => {
    expect(persistOptions.dehydrateOptions?.shouldDehydrateMutation?.({} as never)).toBe(false);
  });

  it('excludes the session query and includes every other query', () => {
    const shouldDehydrateQuery = persistOptions.dehydrateOptions?.shouldDehydrateQuery;
    expect(shouldDehydrateQuery).toBeDefined();

    const sessionQuery = { queryKey: ['session'] } as never;
    const entriesQuery = { queryKey: ['entries'] } as never;

    expect(shouldDehydrateQuery!(sessionQuery)).toBe(false);
    expect(shouldDehydrateQuery!(entriesQuery)).toBe(true);
  });

  it('never ages out the persisted cache — the point is offline viewing however stale', () => {
    expect(persistOptions.maxAge).toBe(Infinity);
  });

  it('exposes the same persister instance as idbPersister', () => {
    expect(persistOptions.persister).toBe(idbPersister);
  });
});
