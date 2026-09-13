// The year_configs rows, for resolving the current (or a switched) year's
// limits via src/lib/quota/yearConfig.ts. Limits change roughly yearly, so
// this mirrors useParents.ts: a long staleTime and no focus refetch keep it
// from refetching on every screen focus. The editing device sees its own save
// instantly via the mutation's invalidate; the other device picks it up on
// its next mount or after the stale window (Open Question 5).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listYearConfigs, upsertYearConfig } from '../api/config';
import type { YearConfig } from '../api/types';

export type { YearConfig } from '../api/types';

export const yearConfigsQueryKey = ['year-configs'] as const;

const ONE_HOUR = 60 * 60 * 1000;

export function useYearConfigs() {
  return useQuery<YearConfig[]>({
    queryKey: yearConfigsQueryKey,
    queryFn: () => listYearConfigs(),
    staleTime: ONE_HOUR,
    refetchOnWindowFocus: false,
  });
}

export interface UseYearConfigMutations {
  upsert: ReturnType<
    typeof useMutation<YearConfig, unknown, { year: number; input: unknown }>
  >;
}

/** The simple invalidate-on-success shape from useEntries.ts — no optimistic
 *  cache splice, since there are only a handful of config rows. */
export function useYearConfigMutations(): UseYearConfigMutations {
  const queryClient = useQueryClient();

  const upsert = useMutation<YearConfig, unknown, { year: number; input: unknown }>({
    mutationFn: ({ year, input }) => upsertYearConfig(year, input),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: yearConfigsQueryKey }),
  });

  return { upsert };
}
