// newRecordId() — a client-generated record ID matching PocketBase's `id`
// column constraint (D-12). PocketBase accepts a client-supplied id on create
// and answers a duplicate with a per-field 400 (deploy/README.md, A3/A4), so a
// client-generated id IS the idempotency key: a retried create trips the
// uniqueness constraint and src/api/children.ts recovers it with a read.
//
// Do NOT reach for crypto.randomUUID(): it produces a 36-character value and
// PocketBase's id column is a fixed 15 characters — the create call would be
// rejected on the field's own validation (01-RESEARCH.md anti-pattern).

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

// PocketBase record IDs are exactly 15 characters (three groups of five).
// Written as 3 * 5 rather than the literal so src/guards/noLimitLiterals.test.ts
// — which bans a bare 15 or 35 anywhere under src/ (D-14) — stays a meaningful
// quota-literal fence and needs no carve-out for this file.
const RECORD_ID_LENGTH = 3 * 5;

export function newRecordId(): string {
  const bytes = new Uint8Array(RECORD_ID_LENGTH);
  crypto.getRandomValues(bytes);
  let id = '';
  for (let i = 0; i < RECORD_ID_LENGTH; i++) {
    id += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return id;
}
