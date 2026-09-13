// The two seeded parent rows, for resolving an entry's `parentId` to a display
// name and for the entry-form parent selector. Parents rarely change (a
// one-time rename in Settings, D-17), so the query is effectively static — a
// long staleTime keeps it from refetching on every screen focus. A rename's
// invalidate makes the renaming device see it immediately; every other
// consumer (QuotaCard, needs-attention, the /log parent selector) resolves
// the id through this same hook, so the new name propagates for free.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listParents, renameParent } from '../api/config';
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

export interface UseParentMutations {
  rename: ReturnType<
    typeof useMutation<Parent, unknown, { parentId: string; displayName: string }>
  >;
}

export function useParentMutations(): UseParentMutations {
  const queryClient = useQueryClient();

  const rename = useMutation<Parent, unknown, { parentId: string; displayName: string }>({
    mutationFn: ({ parentId, displayName }) => renameParent(parentId, displayName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: parentsQueryKey }),
  });

  return { rename };
}
