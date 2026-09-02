// TanStack Query wrappers for the entries list and its three mutations. The
// list refetches on window focus and on mount — that refetch is the whole of
// the cross-device sync story (mirrors useChildren). Each mutation invalidates
// the entries key on success; `add` also prepends the created row into the
// cache so a just-saved episode is findable immediately by the quick-log
// navigate-to-edit and shows in History without waiting for the refetch
// (Pitfall 6).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createEntry,
  deleteEntry,
  listEntries,
  updateEntry,
} from '../api/entries';
import type { Entry } from '../api/types';
import type { EntryInput, EntryPatch } from '../schemas/entry';

// Re-exported so screens and components depend only on this hook module for
// both data and the DTO types (D-04 layering — screens never reach into
// src/api/).
export type { Entry, NoteStatus, SubmissionStatus } from '../api/types';

export const entriesQueryKey = ['entries'] as const;

export function useEntries() {
  return useQuery<Entry[]>({
    queryKey: entriesQueryKey,
    queryFn: () => listEntries(),
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    staleTime: 0,
  });
}

export interface UseEntryMutations {
  add: ReturnType<typeof useMutation<Entry, unknown, EntryInput>>;
  edit: ReturnType<
    typeof useMutation<Entry, unknown, { id: string; patch: EntryPatch }>
  >;
  remove: ReturnType<typeof useMutation<void, unknown, string>>;
}

export function useEntryMutations(): UseEntryMutations {
  const queryClient = useQueryClient();
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: entriesQueryKey });

  const add = useMutation<Entry, unknown, EntryInput>({
    mutationFn: (input) => createEntry(input),
    onSuccess: (created) => {
      queryClient.setQueryData<Entry[]>(entriesQueryKey, (old) =>
        old ? [created, ...old.filter((e) => e.id !== created.id)] : [created],
      );
      return invalidate();
    },
  });

  const edit = useMutation<Entry, unknown, { id: string; patch: EntryPatch }>({
    mutationFn: ({ id, patch }) => updateEntry(id, patch),
    onSuccess: invalidate,
  });

  const remove = useMutation<void, unknown, string>({
    mutationFn: (id) => deleteEntry(id),
    onSuccess: invalidate,
  });

  return { add, edit, remove };
}
