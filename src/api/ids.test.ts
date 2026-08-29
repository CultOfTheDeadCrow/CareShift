import { describe, expect, it } from 'vitest';

import { newRecordId } from './ids';

describe('newRecordId', () => {
  it('returns a 15-character string', () => {
    expect(newRecordId()).toHaveLength(15);
  });

  it('draws only from a lowercase-alphanumeric alphabet', () => {
    for (let i = 0; i < 200; i++) {
      expect(newRecordId()).toMatch(/^[a-z0-9]{15}$/);
    }
  });

  it('produces a different value on two consecutive calls', () => {
    expect(newRecordId()).not.toBe(newRecordId());
  });

  it('is not the 36-character crypto.randomUUID() shape', () => {
    // 01-RESEARCH.md anti-pattern: a standard UUID is 36 chars and PocketBase's
    // id column rejects it. This guards against a regression back to randomUUID.
    expect(newRecordId()).not.toContain('-');
    expect(newRecordId().length).not.toBe(36);
  });
});
