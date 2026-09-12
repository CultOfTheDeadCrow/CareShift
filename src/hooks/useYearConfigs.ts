// The year_configs rows, for resolving the current (or a switched) year's
// limits via src/lib/quota/yearConfig.ts. Limits change roughly yearly, so
// this mirrors useParents.ts: a long staleTime and no focus refetch keep it
// from refetching on every screen focus.
import { useQuery } from '@tanstack/react-query';

import { listYearConfigs } from '../api/config';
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
