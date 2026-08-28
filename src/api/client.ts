// The single PocketBase SDK instance (D-04). This is the ONLY file in the
// repository that may import the `pocketbase` package — every other module
// under src/api/ imports `pb` from here. Enforced by eslint.config.js
// (no-restricted-imports).
import PocketBase from 'pocketbase';

import { env } from '../platform/env';

export const pb = new PocketBase(env.VITE_PB_URL);
// SDK default: LocalAuthStore persists the auth token to localStorage under
// the key 'pocketbase_auth' and auto-syncs across browser tabs via the
// storage event.
