// TanStack Query wrappers for the children list and its four mutations. The
// list refetches on window focus and on mount — that refetch is the whole of
// ACCT-03's cross-device sync (01-RESEARCH.md: a realtime subscription is an
// available upgrade the requirement does not call for). Each mutation
// invalidates the children key on success so the list reflects the change.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  archiveChild,
  createChild,
  listChildren,
  restoreChild,
  updateChild,
} from '../api/children';
import type { ChildInput, ChildPatch } from '../schemas/child';
import type { Child } from '../api/types';

// Re-exported so the Children screen and its components depend only on this
// hook module for both data and the DTO type (D-04 layering — screens never
// reach into src/api/).
export type { Child } from '../api/types';

export const childrenQueryKey = ['children'] as const;

export function useChildren() {
  return useQuery<Child[]>({
    queryKey: childrenQueryKey,
    queryFn: () => listChildren(),
    // ACCT-03: a change made on the other phone shows up when this phone comes
    // back to the foreground or the screen remounts — no manual reload.
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    staleTime: 0,
  });
}

export interface UseChildMutations {
  add: ReturnType<typeof useMutation<Child, unknown, ChildInput>>;
  edit: ReturnType<typeof useMutation<Child, unknown, { id: string; patch: ChildPatch }>>;
  archive: ReturnType<typeof useMutation<Child, unknown, string>>;
  restore: ReturnType<typeof useMutation<Child, unknown, string>>;
}

export function useChildMutations(): UseChildMutations {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: childrenQueryKey });

  const add = useMutation<Child, unknown, ChildInput>({
    mutationFn: (input) => createChild(input),
    onSuccess,
  });

  const edit = useMutation<Child, unknown, { id: string; patch: ChildPatch }>({
    mutationFn: ({ id, patch }) => updateChild(id, patch),
    onSuccess,
  });

  const archive = useMutation<Child, unknown, string>({
    mutationFn: (id) => archiveChild(id),
    onSuccess,
  });

  const restore = useMutation<Child, unknown, string>({
    mutationFn: (id) => restoreChild(id),
    onSuccess,
  });

  return { add, edit, archive, restore };
}
