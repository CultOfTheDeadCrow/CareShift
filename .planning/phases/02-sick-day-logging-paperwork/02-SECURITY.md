---
phase: 2
slug: sick-day-logging-paperwork
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on (high) severity
threats_open: 0
asvs_level: 1
created: 2026-09-02
---

# Phase 2 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| browser → PocketBase HTTPS API | The only network hop. There is no server code tier — the collection rules **are** the authorization. | GDPR Art. 9 special-category data (children's sick days) |
| form input → `src/api/entries.ts` | The single validation seam: `entryInput` / `entryPatch` `.parse()` runs before every SDK call; no server middleware re-checks. | Untrusted form values, two status enums, two dates |
| `src/api/*` → hooks / components | The DTO boundary. No raw SDK record and no `ClientResponseError` shape crosses it (D-04). | Mapped DTOs only |
| user intent → destructive action | The delete path removes GDPR Art. 9 data permanently with no tombstone and no restore. | Children's sick-day history |
| device-local storage → app state | `src/platform/prefs.ts` is the only module that touches browser storage; nothing it stores is authoritative. | PocketBase record ids only (no names, dates, or health values) |
| optimistic UI state → server state | The status sheet shows a value before the server confirms it, so a failed write must visibly reconcile. | Note / submission status flags |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Information Disclosure | `entries` collection rules (`pb_migrations/1756400900_create_entries.js`) | high | mitigate | All five rules assigned literally to `@request.auth.id != ""`; `src/guards/migrationRules.test.ts` fails the build on an unset key; `scripts/verify-entries-collection.sh` proves unauthenticated GET/POST/PATCH/DELETE are all refused. | closed |
| T-02-02 | Tampering | `src/api/entries.ts` write path | medium | mitigate | `entryInput` / `entryPatch` `.parse()` before every SDK call; both status enums and both dates validated at the seam; status defaults written by `createEntry`, never accepted from the caller (D-06). Pinned by `src/api/entries.test.ts`. | closed |
| T-02-03 | Tampering | `child` / `parent` relation fields | medium | mitigate | `cascadeDelete: false` on both relations, so removing a child or parent row can never silently erase sick-day history; asserted by `scripts/verify-entries-collection.sh`. | closed |
| T-02-04 | Tampering | retried `createEntry` | medium | mitigate | Client-generated 15-char id from `src/api/ids.ts` is the idempotency key; a duplicate-id 400 is recovered with a read (`getOne`), so a retry cannot produce a second episode. Pinned by `src/api/entries.test.ts`. | closed |
| T-02-06 | Elevation of Privilege | `deleteRule` granted on `entries` | medium | mitigate | The grant is the authenticated-user expression only — never public — and scoped to `entries`; `children` keeps `deleteRule: null`. `src/guards/entriesApiSurface.test.ts` asserts every delete call targets the entries collection and no other. | closed |
| T-02-07 | Information Disclosure | new screens (`Log.tsx`, `History.tsx`, `icons/index.tsx`) | high | mitigate | `src/guards/noThirdPartyAssets.test.ts` green: no CDN asset, webfont, or analytics on screens that render children's health data. Icons are hand-authored inline SVG; no icon/component package added. | closed |
| T-02-08 | Tampering | `src/lib/entryDates.ts` cross-year rule | medium | mitigate | Pure `cross_year` guard prevents a range straddling 31 December (which would mis-bucket a year of Phase 3 quota); exhaustive boundary unit tests, green under a non-EU timezone; the form blocks submit while the rule is violated. | closed |
| T-02-09 | Denial of Service (data loss) | delete path (`Log.tsx` + `deleteEntry`) | medium | mitigate | Modal confirm via the audited `Dialog` (focus trap, Escape, backdrop close, opener-focus restore), destructive-variant confirm button, "permanently removes" copy, and a visible failure path that keeps the dialog open. Residual (no tombstone) accepted — see R-02-03. | closed |
| T-02-12 | Spoofing (of state) | optimistic status write in `StatusSheet` | medium | mitigate | A failed write reverts both the radio and the row badge to the last saved value and renders the update-failure copy with the sheet still open, so the UI never shows an unsaved value as saved. | closed |
| T-02-13 | Tampering | quick-log prefill (`src/platform/prefs.ts`) | medium | mitigate | Cached ids are validated against the loaded active-children and parents lists before use; an invalid id yields no pre-selection rather than a silent substitution. Prefilled controls are visible and changeable before save. | closed |
| T-02-SC | Tampering (supply chain) | npm installs | high | mitigate | Zero packages added this phase — `package.json` untouched across all Phase 2 commits. `02-RESEARCH.md` §"Package Legitimacy Audit" records 0 added, 0 `[SUS]`, 0 `[SLOP]`; the one candidate (`date-fns`) was audited `OK` and deliberately not added. | closed |
| T-02-05 | Information Disclosure | `src/platform/prefs.ts` on a shared device | low | accept | Keys hold PocketBase record ids only — never a name, date, or health value — and there is one shared household account. Documented in the module header; a future "sign out clears local data" task must clear both keys. See R-02-01. | closed — below `high` threshold (non-blocking) |
| T-02-10 | Repudiation | overlap warning "Save anyway" bypass | low | accept | Deliberately writes a second overlapping episode with no server-side constraint (D-25) — backfill and genuine double-illness must stay recordable; Phase 3 counts distinct calendar dates, so a duplicate day is counted once. See R-02-02. | closed — below `high` threshold (non-blocking) |
| T-02-11 | Information Disclosure | new colour token, `StatusBadge` / `StatusFields` | low | mitigate | `src/guards/noThirdPartyAssets.test.ts` stays green; components are hand-authored with native radio inputs, no component or icon package. | closed — below `high` threshold |
| T-02-14 | Information Disclosure | `StatusSheet` and the three filter controls | low | mitigate | `src/guards/noThirdPartyAssets.test.ts` stays green; the sheet, its glyph, and the filter controls are hand-authored native elements; no package introduced. | closed — below `high` threshold |

*Status: open · closed · closed — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above `high` count toward `threats_open`*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-02-01 | T-02-05 | `src/platform/prefs.ts` stores PocketBase record ids only — no names, dates, or health values — under a single shared household account, so the ids identify nothing the device's user cannot already see. Module header notes a future "sign out clears local data" task that must clear both keys. | CultOfTheDeadCrow | 2026-09-02 |
| R-02-02 | T-02-10 | The "Save anyway" overlap bypass is the product decision (D-25): backfill and genuine double-illness must stay recordable, and Phase 3 counts distinct calendar dates so a duplicate day is counted once. | CultOfTheDeadCrow | 2026-09-02 |
| R-02-03 | T-02-09 | Permanent delete has no tombstone and no restore. Deferred with the v2 offline-sync work; recorded in `02-CONTEXT.md` Deferred Ideas. Confirm dialog + visible failure path mitigate accidental loss in the interim. | CultOfTheDeadCrow | 2026-09-02 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-09-02 | 15 | 15 | 0 | gsd-secure-phase (L1 grep audit — register authored at plan time, ASVS L1, short-circuit) |

**Audit method:** All three PLAN files carried parseable `<threat_model>` blocks
(`register_authored_at_plan_time: true`). Each threat's named mitigation artifact was
confirmed present at grep depth: collection-rule migration, `src/guards/*` tests,
`scripts/verify-entries-collection.sh`, `src/api/entries.ts` validation seam,
`src/lib/entryDates.ts` cross-year guard, `Log.tsx` delete confirm, `StatusSheet.tsx`
optimistic reconcile, and `src/platform/prefs.ts` id validation. Full test suite green
(215 passed / 25 files). `threats_open: 0` with `register_authored_at_plan_time: true`
and `asvs_level: 1` → short-circuit; no deeper auditor pass required.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-09-02
