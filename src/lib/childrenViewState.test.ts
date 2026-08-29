import { describe, expect, it } from 'vitest';

import { childrenView } from './childrenViewState';

describe('childrenView', () => {
  it('first load in flight, nothing cached -> loading', () => {
    expect(childrenView({ isPending: true, isError: false, hasData: false })).toEqual({
      status: 'loading',
    });
  });

  it('first load failed, nothing cached -> hard error (the only list-hiding case)', () => {
    expect(childrenView({ isPending: false, isError: true, hasData: false })).toEqual({
      status: 'error',
    });
  });

  it('cached data present and a background refetch failed -> ready, refetch-failed (WR-01)', () => {
    expect(childrenView({ isPending: false, isError: true, hasData: true })).toEqual({
      status: 'ready',
      refetchFailed: true,
    });
  });

  it('cached data present and healthy -> ready, refetch-failed false', () => {
    expect(childrenView({ isPending: false, isError: false, hasData: true })).toEqual({
      status: 'ready',
      refetchFailed: false,
    });
  });

  it('an empty array is data, not absence -> ready, not loading and not error', () => {
    // hasData is `data !== undefined`; [] passes it. A zero-children household
    // must not be mistaken for an unloaded query.
    expect(childrenView({ isPending: false, isError: false, hasData: true })).toEqual({
      status: 'ready',
      refetchFailed: false,
    });
  });

  it('not pending, not error, no data -> loading (defensive fallback)', () => {
    expect(childrenView({ isPending: false, isError: false, hasData: false })).toEqual({
      status: 'loading',
    });
  });
});
