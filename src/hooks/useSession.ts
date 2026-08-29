import { useQuery } from '@tanstack/react-query';

import { getSession } from '../api/auth';
import type { Session } from '../api/auth';

export const sessionQueryKey = ['session'] as const;

/**
 * The auth gate's only data source. Components read the session through this
 * hook and never call the api module directly (D-04 layering).
 *
 * `getSession()` reads the SDK's persisted auth store synchronously, so the
 * pending window is a single tick — the SplashScreen's entrance delay covers
 * it. After login/logout, invalidate `sessionQueryKey` to re-probe.
 */
export function useSession() {
  return useQuery<Session | null>({
    queryKey: sessionQueryKey,
    queryFn: () => getSession(),
    staleTime: Infinity,
  });
}
