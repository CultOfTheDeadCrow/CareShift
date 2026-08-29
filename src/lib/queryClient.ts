import { QueryClient } from '@tanstack/react-query';

/**
 * The app's single QueryClient. Kept deliberately small in Phase 1 — the
 * session probe and (from plan 01-03) the children list are the only queries.
 * Phase 4 layers cache persistence on top of this for offline viewing.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: true,
      staleTime: 30_000,
    },
  },
});
