// The two seeded parent rows, for resolving an entry's `parentId` to a display
// name and for the entry-form parent selector. Parents never change in this
// phase (no add/remove/rename UI), so the query is effectively static — a long
// staleTime keeps it from refetching on every screen focus.
import { useQuery } from '@tanstack/react-query';

import { listParents } from '../api/config';
import type { Parent } from '../api/types';

export type { Parent } from '../api/types';

export const parentsQueryKey = ['parents'] as const;

const ONE_HOUR = 60 * 60 * 1000;

export function useParents() {
  return useQuery<Parent[]>({
    queryKey: parentsQueryKey,
    queryFn: () => listParents(),
    staleTime: ONE_HOUR,
    refetchOnWindowFocus: false,
  });
}
