import { describe, expect, it } from 'vitest';

import { isAborted, isDuplicateId, isUnauthorized } from './errors';

// Shapes mirror the PocketBase SDK's ClientResponseError: a numeric `status`,
// a `response` object holding the parsed body ({ data: { <field>: { code } } }),
// and an `isAbort` flag. deploy/README.md records the observed duplicate-id
// body: status 400, data.id.code === 'validation_not_unique'.
const duplicateIdError = {
  status: 400,
  response: { data: { id: { code: 'validation_not_unique', message: 'Value must be unique.' } }, message: 'Failed to create record.', status: 400 },
  isAbort: false,
};

const unauthorizedError = {
  status: 401,
  response: { data: {}, message: 'The request requires valid record authorization token.', status: 401 },
  isAbort: false,
};

const notFoundError = {
  status: 404,
  response: { data: {}, message: "The requested resource wasn't found.", status: 404 },
  isAbort: false,
};

const abortError = { status: 0, response: {}, isAbort: true };

const networkError = new Error('Failed to fetch');

describe('isDuplicateId', () => {
  it('is true for a 400 carrying a per-field id error', () => {
    expect(isDuplicateId(duplicateIdError)).toBe(true);
  });

  it('is false for a 401', () => {
    expect(isDuplicateId(unauthorizedError)).toBe(false);
  });

  it('is false for a 404', () => {
    expect(isDuplicateId(notFoundError)).toBe(false);
  });

  it('is false for a generic network failure', () => {
    expect(isDuplicateId(networkError)).toBe(false);
  });

  it('is false for a 400 with no id field error (e.g. a name validation failure)', () => {
    expect(
      isDuplicateId({ status: 400, response: { data: { name: { code: 'validation_required' } } } }),
    ).toBe(false);
  });
});

describe('isAborted', () => {
  it('is true for the SDK request-cancellation error', () => {
    expect(isAborted(abortError)).toBe(true);
  });

  it('is false for a real failure', () => {
    expect(isAborted({ status: 500, response: {}, isAbort: false })).toBe(false);
  });

  it('is false for a generic network failure', () => {
    expect(isAborted(networkError)).toBe(false);
  });
});

describe('isUnauthorized', () => {
  it('is true for a 401', () => {
    expect(isUnauthorized(unauthorizedError)).toBe(true);
  });

  it('is false for a 400 and a 404', () => {
    expect(isUnauthorized(duplicateIdError)).toBe(false);
    expect(isUnauthorized(notFoundError)).toBe(false);
  });
});
