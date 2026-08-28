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

export function logout(): void {
  // No server-side logout endpoint exists — PocketBase is stateless. This
  // clears only this device's local token; the token itself remains valid
  // server-side until natural expiry.
  pb.authStore.clear();
}
