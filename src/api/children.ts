// STUB (RED) — see src/api/children.test.ts
import type { Child } from './types';

export async function listChildren(): Promise<Child[]> {
  return [];
}
export async function createChild(_input: unknown): Promise<Child> {
  throw new Error('not implemented');
}
export async function updateChild(_id: string, _patch: unknown): Promise<Child> {
  throw new Error('not implemented');
}
export async function archiveChild(_id: string): Promise<Child> {
  throw new Error('not implemented');
}
export async function restoreChild(_id: string): Promise<Child> {
  throw new Error('not implemented');
}
