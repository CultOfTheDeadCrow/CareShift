import { describe, expect, it } from 'vitest';

import { QUOTA_NEAR_CHILD, QUOTA_NEAR_PARENT, overOf, quotaState, remainingOf } from './state';

describe('quotaState — the boundary matrix (D-04), per-child limit (limit=15, threshold=3)', () => {
  it('used=11 (remaining=4) is ok', () => {
    expect(quotaState(11, 15, QUOTA_NEAR_CHILD)).toBe('ok');
  });

  it('used=limit-1=14 (remaining=1) is near', () => {
    expect(quotaState(14, 15, QUOTA_NEAR_CHILD)).toBe('near');
  });

  it('used=12 (remaining=3, the boundary) is near — fires with <=', () => {
    expect(quotaState(12, 15, QUOTA_NEAR_CHILD)).toBe('near');
  });

  it('used=limit=15 (remaining=0) is at_limit, not near, even though 0<=3', () => {
    expect(quotaState(15, 15, QUOTA_NEAR_CHILD)).toBe('at_limit');
  });

  it('used=limit+3=18 is over', () => {
    expect(quotaState(18, 15, QUOTA_NEAR_CHILD)).toBe('over');
  });
});

describe('quotaState — the boundary matrix (D-05), per-parent cap (limit=35, threshold=5)', () => {
  it('used=29 (remaining=6) is ok', () => {
    expect(quotaState(29, 35, QUOTA_NEAR_PARENT)).toBe('ok');
  });

  it('used=limit-1=34 (remaining=1) is near', () => {
    expect(quotaState(34, 35, QUOTA_NEAR_PARENT)).toBe('near');
  });

  it('used=30 (remaining=5, the boundary) is near — fires with <=', () => {
    expect(quotaState(30, 35, QUOTA_NEAR_PARENT)).toBe('near');
  });

  it('used=limit=35 (remaining=0) is at_limit, not near', () => {
    expect(quotaState(35, 35, QUOTA_NEAR_PARENT)).toBe('at_limit');
  });

  it('used=limit+3=38 is over', () => {
    expect(quotaState(38, 35, QUOTA_NEAR_PARENT)).toBe('over');
  });
});

describe('remainingOf / overOf — never negative', () => {
  it('remainingOf(18, 15) is 0, never negative', () => {
    expect(remainingOf(18, 15)).toBe(0);
  });

  it('overOf(18, 15) is 3', () => {
    expect(overOf(18, 15)).toBe(3);
  });

  it('overOf(11, 15) is 0 — under the limit is never "negative over"', () => {
    expect(overOf(11, 15)).toBe(0);
  });

  it('remainingOf(4, 15) is 11 for an under-limit figure', () => {
    expect(remainingOf(4, 15)).toBe(11);
  });
});
