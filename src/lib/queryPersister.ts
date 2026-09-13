// IndexedDB-backed TanStack Query persister (PWA-02). Persists the app's
// single `queryClient` (src/lib/queryClient.ts) so the four data queries
// (entries/children/parents/year-configs) render from the last successful
// fetch immediately on a cold, network-less open, before any request resolves.
//
// Uses `createAsyncStoragePersister`, not `@tanstack/query-sync-storage-
// persister`'s `createSyncStoragePersister` that 04-RESEARCH named: reading
// that package's own installed source (5.102.8) shows its `restoreClient`
// calls `storage.getItem(key)` synchronously and feeds the result straight
// into `JSON.parse` with no `await` — it only tolerates a *synchronous*
// storage object despite the misleading claim that the "sync" in its name
// refers to an interface that "tolerates promise-returning members". Against
// `idb-keyval`'s genuinely async `get`, that would `JSON.parse` a pending
// Promise. `createAsyncStoragePersister` (same TanStack Query 5.102.8
// monorepo release, same org, verified via `npm view`) is the package the
// sync persister's own source recommends via an inline `@deprecated` tag for
// exactly this case, and its `restoreClient`/`persistClient` both `await`
// every storage call.
//
// Two deliberate exclusions from what gets written to disk:
//   - `shouldDehydrateMutation: () => false` — TanStack Query's dehydration
//     includes paused/offline mutations by default. Persisting one would turn
//     this cache into exactly the offline write queue PROJECT.md's Out of
//     Scope section and the ROADMAP Phase 4 note both forbid: offline is
//     read-only by product decision, so no mutation is ever written here.
//   - `shouldDehydrateQuery` excludes the `session` query
//     (`src/hooks/useSession.ts`'s `sessionQueryKey`). `Session` (src/api/auth.ts)
//     is `{ id, email }` — it holds no raw token (PocketBase's own
//     `LocalAuthStore` already persists that independently in localStorage) —
//     but the session is re-derived synchronously from `pb.authStore` on every
//     boot, so it has zero offline value. Excluding it avoids duplicating the
//     account email into a second at-rest store for nothing (RESEARCH Open
//     Question 1, resolved).
import { get, set, del } from 'idb-keyval';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

// idb-keyval's get/set/del are genuinely async; createAsyncStoragePersister's
// storage interface awaits every call, which is what makes this adapter
// correct (see the file-header note above). The object literal already
// structurally satisfies `createAsyncStoragePersister`'s expected
// `AsyncStorage<string> | undefined | null` parameter type (idb-keyval's
// Promise-returning get/set/del are assignable to that interface's
// `MaybePromise<...>` members) — no cast is needed, and WR-02 (04-REVIEW.md)
// flagged the previous `as unknown as Storage` cast as actively harmful: it
// pointed at the unrelated, synchronous browser Web Storage DOM interface
// instead, silently discarding TypeScript's ability to catch a future
// shape mismatch here.
export const idbPersister = createAsyncStoragePersister({
  storage: {
    getItem: (key: string) => get(key),
    setItem: (key: string, value: string) => set(key, value),
    removeItem: (key: string) => del(key),
  },
  key: 'careshift-query-cache',
});

export const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: idbPersister,
  // Never age out — the point is offline VIEWING, however stale.
  maxAge: Infinity,
  dehydrateOptions: {
    shouldDehydrateMutation: () => false,
    shouldDehydrateQuery: (query) => query.queryKey[0] !== 'session',
  },
};
