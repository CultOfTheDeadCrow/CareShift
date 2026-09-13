---
phase: 03
slug: quota-overview-limits-alerts
status: verified
threats_open: 0
asvs_level: 1
created: 2026-09-13
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| PocketBase → SPA | `year_configs` / `entries` / `children` / `parents` records cross into the client; the client derives all quota figures from them | Quota numbers, child/parent display names, entry dates |
| SPA module seam (`src/api/*` → everything else) | Only `src/api/*` may hold the PocketBase SDK; every other module receives already-mapped DTOs | Mapped DTOs only, no raw SDK objects |
| Engine → UI | The view-model (`buildOverview`) is the only channel; components receive computed figures and never re-derive them | Computed quota state (`used`/`limit`/`state`/`over`) |
| SPA → router | A needs-attention row builds a `/log?id=…` URL from a record id | PocketBase record id |
| Form input → save flow | User-supplied dates, child and parent cross the gate chain before any mutation | Entry field values |
| User form input → PocketBase | Two numbers and two free-text names cross from the Settings form into stored records | `per_child_limit`/`per_parent_cap` integers, parent `display_name` |
| SPA → `year_configs` / `parents` write rules | The shared authenticated session is the only gate on both collections | Auth token |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Tampering | `src/api/config.ts` seam | medium | mitigate | `src/guards/configApiSurface.test.ts` asserts no `.delete(` call and no collection literal beyond `year_configs`/`parents` in the whole file (scan is file-scope, so it covers the 03-05 write additions without needing its own edit); `eslint no-restricted-imports` blocks the SDK outside `src/api/*` | closed |
| T-03-02 | Denial of Service (cosmetic) | `eachYmdInclusive` (`src/lib/quota/dateRange.ts`) | low | mitigate | `MAX_ITERATIONS = 100_000` hard ceiling verified in source; post-review fix (WR-03, commit `f72a382`) also validates month/day ranges before entering the loop | closed |
| T-03-03 | Information Disclosure | Overview error copy | low | mitigate | `LOAD_FAILED` string names only the connection ("Couldn't load your overview. Check your connection, then retry."), never a child name, date, or health detail | closed |
| T-03-04 | Elevation of Privilege | `year_configs` read | low | accept | `listRule` is authenticated-only (migrated in Phase 2); unauthenticated read returns zero rows. No change this phase. | closed (accepted) |
| T-03-05 | Tampering | Child/parent name rendered in `QuotaCard` (stored XSS) | medium | mitigate | `grep -rn dangerouslySetInnerHTML src/` returns no matches; React escapes text children by default; names are length-bounded by the `children`/`parents` migrations | closed |
| T-03-06 | Denial of Service (cosmetic) | An absurd `per_child_limit` breaking the pill layout | low | mitigate | The 03-05 zod ceiling (`LIMIT_MAX = 366`) bounds the limit; `QuotaStateMarker`/`QuotaCard` CSS sets `white-space: nowrap` and `flex-shrink: 0` on the figure group and pill — visually confirmed at 320px in this phase's UAT (test 1) | closed |
| T-03-07 | Repudiation | Quota state implying an authorization decision | low | accept | Counts are advisory only (D-11); nothing in Phase 3 blocks or gates a save on them — reconfirmed by UAT test 5/6 human sign-off | closed (accepted) |
| T-03-08 | Tampering | `/log?id=…` link built from a record id | low | mitigate | `NeedsAttentionList.tsx` uses react-router's `<Link to={...}>` (no raw `href` interpolation); the id is already mapped through `src/api/map.ts`; `Log.tsx` resolves an unknown id to a not-found state | closed |
| T-03-09 | Information Disclosure | Needs-attention row copy | low | mitigate | `AttentionRow.reasons` is built only from status-badge labels (pending note / not submitted) — never a comment or diagnosis field | closed |
| T-03-10 | Tampering | Viewing an unconfigured year creating a `year_configs` row | medium | mitigate | `Overview.flows.test.tsx` asserts `upsertYearConfig`/`renameParent` are never called from a render (D-16); viewing never writes | closed |
| T-03-11 | Spoofing | Client trusting its own derived counts for an authorization decision | low | accept | Counts are advisory only; the over-limit gate never blocks a save (D-11, PROJECT.md warn-don't-block); no server-side quota enforcement exists or is wanted | closed (accepted) |
| T-03-12 | Tampering | Concurrent over-limit save from a second device | low | accept | Documented accepted limitation — client-side pre-save read only; `entries`/`year_configs` rules perform no quota enforcement | closed (accepted) |
| T-03-13 | Information Disclosure | Over-limit dialog body copy | low | mitigate | `overLimitBody` in `Log.tsx` names only the meter, parent, child, and day counts — never a health detail, diagnosis, or the episode comment | closed |
| T-03-14 | Repudiation | Dialog copy drifting into legal-entitlement framing | medium | mitigate | Copy constants are module-level, verbatim from the 03-UI-SPEC Copywriting Contract; re-confirmed by human read-aloud pass in this phase's UAT (test 4, test 7) | closed |
| T-03-15 | Tampering | Parent display name rendered in the grid/dialogs/`/log` selector (stored XSS) | medium | mitigate | No `dangerouslySetInnerHTML` anywhere in `src/`; `parentNameInput` trims to a plain string bounded by `PARENT_NAME_MAX = 100`, matching the `parents.display_name` migration column (`max: 100`) | closed |
| T-03-16 | Denial of Service (cosmetic) | An absurd limit value distorting the grid or the over math | medium | mitigate | `yearConfigInput` bounds both numbers via `LIMIT_MAX = 366` / `LIMIT_MIN`; `eachYmdInclusive` carries its own independent iteration ceiling | closed |
| T-03-17 | Tampering | A second SDK call added outside `src/api/` for the new writes | medium | mitigate | `eslint no-restricted-imports` on `pocketbase` (already configured) plus `configApiSurface.test.ts`'s file-scope scan, which structurally covers `upsertYearConfig`/`renameParent` since they live in the same guarded file | closed |
| T-03-18 | Tampering | A two-device race writing a second row for the same year | medium | mitigate | `year_configs` has a migrated `CREATE UNIQUE INDEX idx_year_configs_year`; `upsertYearConfig` recovers via `isDuplicateField(err, 'year')`; the `validation_not_unique` error shape was proven live against a real PocketBase instance in 03-05 Task 3 (`scripts/verify-config-writes.sh`, `deploy/README.md`) | closed |
| T-03-19 | Elevation of Privilege | Deleting a year's limits from the app | low | mitigate | `year_configs.deleteRule: null` in the migration; no delete function exists on the config API seam (guarded by T-03-01's scan); live probe confirmed an authenticated delete attempt returns HTTP 403 | closed |
| T-03-20 | Information Disclosure | Save-failure copy | low | mitigate | `SAVE_FAILED` in `Settings.tsx` names only the connection ("Couldn't save. Check your connection and try again.") — never a name, number, or record id | closed |
| T-03-SC (×5, one per plan) | Tampering | npm/pip/cargo installs | high | mitigate | Not applicable — `git diff` across the full phase range confirms zero changes to `package.json`; no packages were installed in any of the 5 plans | closed (n/a) |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on (`high`) count toward `threats_open`*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-03-01 | T-03-04 | `year_configs` unauthenticated read is already blocked by an authenticated-only `listRule` migrated in Phase 2; no new exposure this phase | Phase 3 plan authors (03-01) | 2026-09-13 |
| AR-03-02 | T-03-07 | Quota state is advisory only by product design (D-11) — no server-side enforcement exists or is wanted | Phase 3 plan authors (03-02); reconfirmed in UAT test 6 | 2026-09-13 |
| AR-03-03 | T-03-11 | The over-limit gate never blocks a save by design (D-11, PROJECT.md warn-don't-block) | Phase 3 plan authors (03-04) | 2026-09-13 |
| AR-03-04 | T-03-12 | Concurrent over-limit save from a second device is a documented client-side-only limitation; no quota enforcement exists at the data layer to race against | Phase 3 plan authors (03-04) | 2026-09-13 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-09-13 | 25 | 25 | 0 | Claude (orchestrator, L1/ASVS-1 grep-depth verification — register was plan-time-authored, short-circuit rule applied per `secure-phase.md` Step 3) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-09-13
