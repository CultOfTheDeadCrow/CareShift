import { useQuery } from '@tanstack/react-query';

import { getSession } from '../api/auth';
import type { Session } from '../api/auth';

export const sessionQueryKey = ['session'] as const;

/**
 * The auth gate's only data source. Components read the session through this
 * hook and never call the api module directly (D-04 layering).
 *
 * `getSession()` is a synchronous read of the SDK's persisted auth store, so
 * re-probing is free and the query never falls back to pending once cached —
 * the SplashScreen's entrance delay covers the single-tick first read and the
 * gate never flashes the splash on a re-probe.
 *
 * Two paths invalidate a session:
 *   - an explicit login / logout re-probes this key;
 *   - an automatic 401 from any query nulls this key (src/lib/queryClient.ts).
 * The probe also re-runs on mount and window focus under the global staleness
 * default, so a cross-tab `authStore.clear()` (propagated by the SDK's storage
 * event) takes effect on the next focus.
 */
export function useSession() {
  return useQuery<Session | null>({
    queryKey: sessionQueryKey,
    queryFn: () => getSession(),
  });
}
