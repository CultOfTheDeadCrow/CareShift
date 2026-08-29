// STUB (RED)
import { useQuery } from '@tanstack/react-query';

import { listChildren } from '../api/children';
import type { Child } from '../api/types';

export const childrenQueryKey = ['children'] as const;

export function useChildren() {
  return useQuery<Child[]>({ queryKey: childrenQueryKey, queryFn: () => listChildren() });
}

export function useChildMutations() {
  return {};
}
