import { QueryCache, QueryClient } from '@tanstack/react-query';

import { clearSession } from '../api/auth';
import { isUnauthorized } from '../api/errors';
import { sessionQueryKey } from '../hooks/useSession';

/**
 * Global 401 handler (WR-02). When any query fails with an expired or missing
 * token, clear the persisted session through the `src/api/` seam and null the
 * cached session query, so `RequireSession` redirects to `/login` instead of
 * the failing screen rendering a misleading connection error. A 500 or an
 * aborted request is left alone — a server hiccup must not sign anyone out.
 */
export function handleQueryError(error: unknown, client: QueryClient): void {
  if (!isUnauthorized(error)) return;
  clearSession();
  client.setQueryData(sessionQueryKey, null);
}

/**
 * Retry predicate. An unauthorized error is never retried — retrying only
 * delays the redirect. Everything else keeps the previous single retry.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isUnauthorized(error)) return false;
  return failureCount < 1;
}

const queryCache = new QueryCache({
  // Safe to reference `queryClient` here: this callback only runs after a query
  // errors, which is always after module construction has completed.
  onError: (error) => handleQueryError(error, queryClient),
});

/**
 * The app's single QueryClient. Kept deliberately small in Phase 1 — the
 * session probe and the children list are the only queries. Phase 4 layers
 * cache persistence on top of this for offline viewing.
 */
export const queryClient = new QueryClient({
  queryCache,
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
    // CR-01 / PWA-03: TanStack Query's default `networkMode: 'online'` PAUSES
    // a mutation fired while offline and auto-replays it the instant
    // `navigator.onLine` flips back — silently turning any ungated (or
    // future, not-yet-gated) mutation-firing control into exactly the
    // offline write queue this project's ROADMAP and `queryPersister.ts`'s
    // header explicitly rule out ("offline is read-only by product
    // decision"). `networkMode: 'always'` makes `.mutate()` attempt the
    // network call immediately regardless of `navigator.onLine`, so an
    // offline mutation fails fast (the normal `onError`/`isError` path)
    // instead of queuing. This is the belt to the per-control
    // `confirmDisabled={!online}` gates' suspenders — a defense-in-depth
    // backstop, not a replacement for gating a control's UI.
    mutations: {
      networkMode: 'always',
    },
  },
});
