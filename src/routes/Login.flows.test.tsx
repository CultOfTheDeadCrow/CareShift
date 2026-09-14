// Rendered-flow test for sign-in and the auth gate it hands off to.
//
// Regression cover for the "login requires two submits" bug
// (.planning/debug/resolved/login-requires-two-submits.md): `Login` navigated to
// `/` while the `session` query still held the stale `null` that the earlier
// `/` -> `/login` bounce (or a sign-out) had cached, so `RequireSession` bounced
// straight back and remounted the form — clearing the password with no error
// banner, because nothing had actually thrown.
//
// The gate is the REAL `RequireSession` from src/App.tsx, not a stand-in, so
// this test tracks the actual redirect logic. `src/api/auth` is mocked at the
// src/api/ seam (D-04) with a flag that mirrors what `pb.authStore` does for
// real: `login()` flips it, `getSession()` reads it synchronously.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SESSION = { id: 'u1', email: 'household@example.com' };

const h = vi.hoisted(() => ({
  authed: { value: false },
  loginImpl: { fn: null as null | (() => Promise<void>) },
}));

vi.mock('../api/auth', () => ({
  login: vi.fn(async () => {
    if (h.loginImpl.fn) return h.loginImpl.fn();
    h.authed.value = true;
  }),
  getSession: vi.fn(() => (h.authed.value ? SESSION : null)),
  logout: vi.fn(() => {
    h.authed.value = false;
  }),
  clearSession: vi.fn(() => {
    h.authed.value = false;
  }),
}));

// src/App.tsx pulls in every route, and those reach src/api/client.ts, whose
// src/platform/env.ts import throws without a build-time VITE_PB_URL. None of
// those screens render here (the protected branch below is a stub), so the SDK
// instance is stubbed rather than configured.
vi.mock('../api/client', () => ({ pb: {} }));

// RequireSession calls useOfflineReady, the app's only consumer of the
// `virtual:pwa-register/react` module, which does not exist outside a Vite
// build with the PWA plugin active.
vi.mock('../platform/pwa', () => ({
  useOfflineReady: () => ({ offlineReady: false, dismiss: () => {} }),
}));

import { RequireSession } from '../App';
import { Login } from './Login';
import { logout } from '../api/auth';
import { sessionQueryKey } from '../hooks/useSession';

const WRONG_CREDENTIALS =
  "That email and password don't match. Check them and try again.";

function makeClient() {
  // Mirrors src/lib/queryClient.ts's production defaults that matter to the
  // gate — a non-zero staleTime plus the default refetch-on-mount — minus the
  // retry, which only slows the failure-path case down.
  return new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
}

function renderApp(options: { initialEntry: string }) {
  const client = makeClient();

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[options.initialEntry]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireSession />}>
            <Route path="/" element={<h2>Overview screen</h2>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

  return client;
}

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'household@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

beforeEach(() => {
  h.authed.value = false;
  h.loginImpl.fn = null;
});

describe('sign-in hands off to the auth gate on the FIRST submit', () => {
  it('signs in on one submit after the cold /-> /login bounce', async () => {
    const user = userEvent.setup();
    // The installed PWA's start_url is `/` (vite.config.ts manifest), so the
    // gate runs first, caches a null session and redirects here. That cached
    // null is the precondition the bug needed.
    renderApp({ initialEntry: '/' });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);

    expect(await screen.findByText('Overview screen')).toBeInTheDocument();
  });

  it('signs back in on one submit after a sign-out', async () => {
    const user = userEvent.setup();
    // Sign out for real rather than seeding a bare null into a fresh client.
    // `/settings` lives INSIDE RequireSession, so by the time handleSignOut
    // runs the gate has necessarily mounted and registered the session query's
    // queryFn. Seeding instead builds a query that has never had a queryFn, and
    // a refetch of one of those cannot call getSession() — it rejects with
    // "Missing queryFn" and refetchQueries swallows it (query-core
    // queryClient.js:154). That is an unreachable state for this app (the only
    // other null-writer, the 401 handler, fires from queries under the gate,
    // and queryPersister.ts excludes the session key), so testing it would
    // assert against a fiction.
    h.authed.value = true;
    const client = renderApp({ initialEntry: '/' });
    await screen.findByText('Overview screen');

    // src/routes/Settings.tsx handleSignOut. No navigate() needed here: the
    // gate is mounted and observing, so it sees the null and redirects itself.
    logout();
    act(() => {
      client.setQueryData(sessionQueryKey, null);
    });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);

    expect(await screen.findByText('Overview screen')).toBeInTheDocument();
  });

  it('signs in on one submit when /login is opened with no cached session', async () => {
    const user = userEvent.setup();
    // The one path that always worked: no cache entry at all, so the gate sits
    // in `isPending` and shows the splash instead of redirecting. Guards
    // against a fix that repairs the stale-null case and breaks this one.
    renderApp({ initialEntry: '/login' });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);

    expect(await screen.findByText('Overview screen')).toBeInTheDocument();
  });

  it('leaves the session cache holding the live session, not a stale null', async () => {
    const user = userEvent.setup();
    const client = renderApp({ initialEntry: '/' });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);
    await screen.findByText('Overview screen');

    expect(client.getQueryData(sessionQueryKey)).toEqual(SESSION);
  });
});

describe('a rejected sign-in still fails visibly', () => {
  it('shows the error banner and stays on /login', async () => {
    const user = userEvent.setup();
    h.loginImpl.fn = () => Promise.reject(Object.assign(new Error(), { status: 400 }));
    renderApp({ initialEntry: '/' });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);

    expect(await screen.findByText(WRONG_CREDENTIALS)).toBeInTheDocument();
    expect(screen.queryByText('Overview screen')).not.toBeInTheDocument();
    // The password is cleared for a retry; the email is not.
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('Email')).toHaveValue('household@example.com');
  });

  it('does not cache a session when sign-in is rejected', async () => {
    const user = userEvent.setup();
    h.loginImpl.fn = () => Promise.reject(Object.assign(new Error(), { status: 400 }));
    const client = renderApp({ initialEntry: '/' });
    await screen.findByRole('heading', { name: 'Sign in' });

    await signIn(user);
    await screen.findByText(WRONG_CREDENTIALS);

    expect(client.getQueryData(sessionQueryKey)).toBeNull();
  });
});
