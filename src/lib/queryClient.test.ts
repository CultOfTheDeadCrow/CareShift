import { afterEach, describe, expect, it, vi } from 'vitest';

// Mock the api/auth seam so importing the query client never constructs a
// PocketBase SDK instance and no VITE_PB_URL is required (children.test.ts style).
const h = vi.hoisted(() => ({ clearSession: vi.fn() }));
vi.mock('../api/auth', () => ({
  clearSession: h.clearSession,
  getSession: vi.fn(() => null),
  login: vi.fn(),
  logout: vi.fn(),
}));

import { sessionQueryKey } from '../hooks/useSession';
import { handleQueryError, queryClient, shouldRetryQuery } from './queryClient';

const httpError = (status: number) => ({ status, response: {}, isAbort: false });
const abortError = { status: 0, response: {}, isAbort: true };

afterEach(() => {
  h.clearSession.mockClear();
  queryClient.clear();
});

describe('handleQueryError', () => {
  it('a 401 clears the session exactly once and nulls the cached session query', () => {
    handleQueryError(httpError(401), queryClient);
    expect(h.clearSession).toHaveBeenCalledTimes(1);
    expect(queryClient.getQueryData(sessionQueryKey)).toBeNull();
  });

  it('a 500 leaves the session store and cache untouched', () => {
    handleQueryError(httpError(500), queryClient);
    expect(h.clearSession).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
  });

  it('an aborted request leaves the session store and cache untouched', () => {
    handleQueryError(abortError, queryClient);
    expect(h.clearSession).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(sessionQueryKey)).toBeUndefined();
  });
});

describe('shouldRetryQuery', () => {
  it('never retries a 401 — an expired token will not heal on retry', () => {
    expect(shouldRetryQuery(0, httpError(401))).toBe(false);
  });

  it('retries a 500 once, then stops (preserves the previous retry: 1)', () => {
    expect(shouldRetryQuery(0, httpError(500))).toBe(true);
    expect(shouldRetryQuery(1, httpError(500))).toBe(false);
  });
});

describe('mutation networkMode (CR-01 / PWA-03)', () => {
  it("defaults every mutation to networkMode 'always', so an offline .mutate() fails fast instead of pausing-and-auto-replaying on reconnect", () => {
    expect(queryClient.getDefaultOptions().mutations?.networkMode).toBe('always');
  });
});
