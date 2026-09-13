import { describe, expect, it } from 'vitest';

import { LIMIT_MAX, LIMIT_MIN, yearConfigInput } from './yearConfig';

const MESSAGE = 'Enter a whole number from 0 to 366.';

describe('yearConfigInput — bounds', () => {
  it('parses a normal pair of limits', () => {
    const parsed = yearConfigInput.parse({ perChildLimit: 15, perParentCap: 35 });
    expect(parsed).toEqual({ perChildLimit: 15, perParentCap: 35 });
  });

  it('accepts the inclusive floor (0)', () => {
    expect(yearConfigInput.safeParse({ perChildLimit: 0, perParentCap: 0 }).success).toBe(true);
  });

  it('accepts the inclusive ceiling (366)', () => {
    expect(
      yearConfigInput.safeParse({ perChildLimit: LIMIT_MAX, perParentCap: LIMIT_MAX }).success,
    ).toBe(true);
  });

  it(`rejects ${LIMIT_MIN - 1} with the exact message`, () => {
    const result = yearConfigInput.safeParse({ perChildLimit: -1, perParentCap: 35 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(MESSAGE);
    }
  });

  it(`rejects ${LIMIT_MAX + 1} with the exact message`, () => {
    const result = yearConfigInput.safeParse({ perChildLimit: 367, perParentCap: 35 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(MESSAGE);
    }
  });

  it('rejects a decimal value with the exact message', () => {
    const result = yearConfigInput.safeParse({ perChildLimit: 15.5, perParentCap: 35 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(MESSAGE);
    }
  });

  it('rejects a missing perChildLimit with the exact message', () => {
    const result = yearConfigInput.safeParse({ perParentCap: 35 });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(MESSAGE);
    }
  });

  it('rejects an empty perParentCap with the exact message', () => {
    const result = yearConfigInput.safeParse({ perChildLimit: 15, perParentCap: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(MESSAGE);
    }
  });

  it('keeps the two fields independent — the same value in both is valid and produces two separate properties', () => {
    const parsed = yearConfigInput.parse({ perChildLimit: 20, perParentCap: 20 });
    expect(parsed.perChildLimit).toBe(20);
    expect(parsed.perParentCap).toBe(20);
    expect(parsed).toEqual({ perChildLimit: 20, perParentCap: 20 });
  });
});
