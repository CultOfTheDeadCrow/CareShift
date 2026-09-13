// Predicates over the PocketBase SDK's structured rejections (ClientResponseError).
// The SDK error carries a numeric `status`, a `response` object holding the
// parsed body ({ data: { <field>: { code, message } }, message, status }), and
// an `isAbort` flag. `.data` is a getter that returns `.response`, so both are
// checked. Keeping this recognition in one place means hooks and components
// never pattern-match on SDK error shapes (D-04).

interface ParsedError {
  status: number | undefined;
  isAbort: boolean;
  fieldErrors: Record<string, { code?: string } | undefined> | undefined;
}

function parse(e: unknown): ParsedError | null {
  if (!e || typeof e !== 'object') return null;
  const err = e as Record<string, unknown>;

  const status = typeof err.status === 'number' ? err.status : undefined;
  const isAbort = err.isAbort === true;

  let fieldErrors: ParsedError['fieldErrors'];
  const body = (err.response ?? err.data) as Record<string, unknown> | undefined;
  if (body && typeof body === 'object') {
    const inner = body.data;
    if (inner && typeof inner === 'object') {
      fieldErrors = inner as ParsedError['fieldErrors'];
    }
  }

  return { status, isAbort, fieldErrors };
}

/**
 * True for a rejection carrying a per-field "not unique" style validation
 * error on `field` — status 400 with a per-field error under `data.<field>`.
 * The broader "any 400 carrying a data.<field> error" shape is accepted
 * (rather than matching the specific `validation_not_unique` code) so a
 * PocketBase version drift degrades to a correct retry rather than a thrown
 * error (01-RESEARCH.md Assumption A4; extended to the `year` field by
 * 03-RESEARCH Assumption A4, closed live in 03-05 Task 3).
 */
export function isDuplicateField(e: unknown, field: string): boolean {
  const err = parse(e);
  if (!err || err.status !== 400 || !err.fieldErrors) return false;
  return Boolean(err.fieldErrors[field]);
}

/**
 * True for the rejection a retried create produces when the client-supplied id
 * is already taken — status 400 with a per-field error under `data.id`. The
 * observed code is `validation_not_unique` (deploy/README.md).
 */
export function isDuplicateId(e: unknown): boolean {
  return isDuplicateField(e, 'id');
}

/**
 * True for the SDK's request auto-cancellation error (Pitfall A). Two hooks
 * hitting the same list endpoint near-simultaneously make the SDK abort one;
 * that abort is not a user-facing failure.
 */
export function isAborted(e: unknown): boolean {
  return parse(e)?.isAbort === true;
}

/** True for a 401 — an expired or missing session token. */
export function isUnauthorized(e: unknown): boolean {
  return parse(e)?.status === 401;
}
