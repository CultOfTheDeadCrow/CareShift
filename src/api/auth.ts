// login and getSession over the shared `users` auth collection (D-07, D-09).
import { pb } from './client';

export async function login(email: string, password: string): Promise<void> {
  await pb.collection('users').authWithPassword(email, password);
  // pb.authStore is now populated and persisted (LocalAuthStore -> localStorage).
}

export interface Session {
  id: string;
  email: string;
}

export function getSession(): Session | null {
  if (!pb.authStore.isValid || !pb.authStore.record) {
    return null;
  }
  const record = pb.authStore.record;
  return { id: record.id as string, email: record.email as string };
}

// Clears this device's persisted auth token. Serves two callers: the
// user-initiated sign-out below, and the automatic 401 handler in
// src/lib/queryClient.ts. Keeping it here preserves the D-04 seam — the SDK
// auth store is only ever touched from inside src/api/.
export function clearSession(): void {
  pb.authStore.clear();
}

export function logout(): void {
  // No server-side logout endpoint exists — PocketBase is stateless (D-09).
  // This clears only THIS device's locally stored token and makes no network
  // call; there is nothing to call and nothing to await. The other parent's
  // phone holds its own independently-issued token and stays signed in. The
  // token cleared here stays cryptographically valid until it expires — that
  // is a PocketBase architectural property, not a bug, and account-wide
  // invalidation ("sign out all devices") is deliberately out of Phase 1
  // scope (01-CONTEXT.md Deferred Ideas).
  clearSession();
}
