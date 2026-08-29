---
status: testing
phase: 01-shared-household-account
source: [01-VERIFICATION.md]
started: 2026-08-29T00:00:00Z
updated: 2026-08-29T00:00:00Z
---

## Current Test

number: 1
name: Two-phone session isolation (SC1, D-09)
expected: |
  Sign in on phone A, then sign in on phone B with the same shared credential.
  Return to phone A and use the app / reload — phone A stays authenticated, no
  forced re-login, no displacement. Then sign out on phone A and confirm phone B
  is still authenticated.
awaiting: user response

## Tests

### 1. Two-phone session isolation (SC1, D-09)
expected: Signing in on a second device leaves the first device's session valid; signing out on one device does not sign the other out.
result: [pending]

### 2. Browser-restart session persistence (ACCT-02)
expected: Sign in, fully close the tab/app, reopen the app URL — the household data renders directly with no password prompt and no flash of a protected screen before the gate resolves.
result: [pending]

### 3. Cross-device child sync (ACCT-03, SC3)
expected: On two signed-in devices — add a child on A and foreground B (it appears), rename on B and return to A (new name shows), archive on A and expand Archived on B (it moved), restore. Every change crosses without a manual reload or app restart.
result: [pending]

### 4. VPS deploy behind Traefik
expected: Provision the Hetzner VPS (DNS, non-interactive SSH), reconcile deploy/careshift-pocketbase.container against the real Foundry/Traefik convention, deploy PocketBase with a Let's Encrypt cert. PocketBase answers 200 on /api/health over public HTTPS; the Admin UI /_/ route is IP- or auth-restricted at Traefik.
result: [pending]

### 5. pb_data survives container recreate
expected: After deploy, `podman stop && podman rm` the PocketBase container and recreate it from the unit file, then sign in — the seeded shared account, the applied-migrations ledger, and all data survive (pb_data is a persisted named volume).
result: [pending]

### 6. Cloudflare Pages publish (01-01 Task 2 in full)
expected: Create the Pages project (build `npm run build`, output `dist`), add `public/_redirects` (SPA fallback to /index.html, 200) and `.nvmrc`, widen PocketBase `--origins` to the Pages production + `*.pages.dev` origins. The deployed URL signs in from a phone browser on mobile data; `/children` deep-link returns index.html not 404; CORS allows the Pages origin and rejects an unrelated Origin.
result: [pending]

### 7. Visual / interaction pass (batched, end-of-phase)
expected: Type renders at the four defined sizes only, body copy legible at 16px, nothing below 14px; text inputs do not zoom the viewport on iOS focus; buttons ≥ 44px tall; splash appears only briefly (or not at all) with no flash of a protected screen; Dialog traps focus and restores it on close; a max-length child name truncates with an ellipsis in the list row, shows full in the edit field, and wraps in the archive dialog title.
result: [pending]

### 8. Manual password-reset walkthrough (ACCT-04, SC4)
expected: Following docs/pocketbase-runbook.md while "locked out", the VPS owner resets the shared users record's password via the PocketBase Admin UI keyed to the account email; both phones then sign in with the new password. The app itself ships no self-service reset form.
result: [pending]

## Summary

total: 8
passed: 0
issues: 0
pending: 8
skipped: 0
blocked: 0

## Gaps
