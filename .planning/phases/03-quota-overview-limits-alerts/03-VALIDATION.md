---
phase: 3
slug: quota-overview-limits-alerts
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-09-08
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Source: `03-RESEARCH.md` → ## Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest ^4.1.11 (jsdom; `test.setupFiles: ['./src/test/setup.ts']`) |
| **Config file** | `vite.config.ts` |
| **Quick run command** | `npm test` (`vitest run`) |
| **TZ run command** | `npm run test:tz` (`cross-env TZ=America/Los_Angeles vitest run`) — **must be green** for `src/lib/quota/` |
| **Full suite command** | `npm test && npm run test:tz` |
| **Estimated runtime** | ~15–30 seconds (jsdom + pure units, all API seams mocked) |

Component-test harness: `*.flows.test.tsx` mock the `src/api/*` seam with `vi.hoisted` + `vi.mock`, render via `QueryClientProvider` + `MemoryRouter`. No live PocketBase needed for automated coverage.

---

## Sampling Rate

- **After every task commit:** Run `npm test`
- **After every plan wave:** Run `npm test && npm run test:tz`
- **Before `/gsd-verify-work`:** Both green + `npm run lint` + `tsc -b`
- **Max feedback latency:** ~30 seconds

---

## Per-Task Verification Map

| Req ID | Behavior | Test Type | Automated Command | File Exists |
|--------|----------|-----------|-------------------|-------------|
| QUOTA-01 | per-child `used/limit/state` correct incl. boundary matrix (limit-1 / limit / limit+3) | unit | `vitest run src/lib/quota/usedDays.test.ts src/lib/quota/state.test.ts` | ❌ W0 |
| QUOTA-02 | per-parent cap semantics (A1); "under per-child, over cap" fires cap alert | unit | `vitest run src/lib/quota/overview.test.ts` | ❌ W0 |
| QUOTA-03 | grid renders card-per-child + overall-cap card from the view-model | flows | `vitest run src/routes/Overview.flows.test.tsx` | ❌ W0 |
| QUOTA-04 | counts are pure over entries; no counter/schema | guard + implicit unit | `npm test` | partial (guard exists) |
| QUOTA-05 | year switcher options = episodes ∪ configs ∪ current, desc; switching re-derives | unit + flows | `vitest run src/lib/quota/yearOptions.test.ts src/routes/Overview.flows.test.tsx` | ❌ W0 |
| QUOTA-06 | clock → 2027-01-01 → default year 2027, grid zero, 2026 intact | unit + flows (fake timers) | `vitest run src/routes/Overview.flows.test.tsx` + TZ run | ❌ W0 |
| QUOTA-07 | over-limit candidate → `over` → Dialog "Save anyway" → mutate called | flows | `vitest run src/routes/Log.flows.test.tsx` | exists; add cases |
| CONF-01 / CONF-02 | `upsertYearConfig` writes exactly one year's row; other years untouched | unit + flows | `vitest run src/routes/Settings.flows.test.tsx` | ❌ W0 |
| CONF-03 | `resolveYearConfig` lazy prior-year fallback + `isInherited` note; adding 2027 row leaves 2026 grid identical | unit | `vitest run src/lib/quota/yearConfig.test.ts src/lib/quota/overview.test.ts` | ❌ W0 |
| CONF-04 | no bare 15/35 under `src/`; verbatim not-legal-advice note present | guard + flows | `npm test` | guard exists |
| ALERT-01 / ALERT-02 | `near` at `<=3` (child) / `<=5` (cap), `<=` not `===` | unit | `vitest run src/lib/quota/state.test.ts` | ❌ W0 |
| ALERT-03 | needs-attention = viewed year's `pending`-note OR `not_submitted`; row → `/log?id=` | unit + flows | `vitest run src/lib/quota/overview.test.ts src/routes/Overview.flows.test.tsx` | ❌ W0 |
| ALERT-04 | delete/edit an episode → flag/list re-derive on next render | flows | `vitest run src/routes/Overview.flows.test.tsx` | ❌ W0 |
| — (fixture) | DST: ranges over 29 Mar 2026 & 25 Oct 2026 count exactly | unit | `npm run test:tz -- src/lib/quota/dateRange.test.ts` | ❌ W0 |
| — (fixture) | year-boundary: 30 Dec + 1–2 Jan episodes → 2 + 2 days | unit | `vitest run src/lib/quota/usedDays.test.ts` | ❌ W0 |
| — (fixture) | overlap same parent+child counts a shared date once | unit | `vitest run src/lib/quota/usedDays.test.ts` | ❌ W0 |
| — (fixture) | non-EU `TZ`: January entries do not shift into December | unit | `npm run test:tz` | ❌ W0 |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

New test files (stubs first, per `tdd_mode: true`):

- [ ] `src/lib/quota/dateRange.test.ts` — DST (29 Mar / 25 Oct 2026), leap day, reversed/malformed → `[]`, boundary-day inclusion; **must pass under `test:tz`**
- [ ] `src/lib/quota/usedDays.test.ts` — distinct-date dedup, overlap-counts-once, year-boundary two-episode split, non-EU TZ
- [ ] `src/lib/quota/state.test.ts` — `over → at_limit → near(<=) → ok` matrix at `used = limit-1 / limit / limit+3`, both thresholds
- [ ] `src/lib/quota/yearConfig.test.ts` — exact hit, lazy prior-year fallback, `isInherited` flag, empty list → `null`, pre-earliest-row (A2)
- [ ] `src/lib/quota/overview.test.ts` — full view-model: card-per-child, archived child with in-year episodes still present, overall-cap card, needs-attention filter + sort, "adding a 2027 config leaves the 2026 model identical", "under per-child on every child but over cap"
- [ ] `src/lib/quota/yearOptions.test.ts` — union rule, descending, empty → `[currentYear]`
- [ ] `src/routes/Overview.flows.test.tsx` — render grid, switch year re-derives, needs-attention row navigates to `/log?id=`, delete-clears-flag, empty-children state, fake-timers 1-Jan
- [ ] `src/routes/Settings.flows.test.tsx` — edit + save limits (mutation called, invalidation), parent rename propagates to a rendered consumer, not-legal-advice note present
- [ ] `src/routes/Log.flows.test.tsx` — add over-limit save cases (Dialog appears, "Save anyway" mutates, "Go back" does not); sequencing with the overlap dialog
- [ ] `src/schemas/yearConfig.test.ts` / `src/schemas/parent.test.ts` — bounds; parent-name max equals the `parents.display_name` migration `max` (mirror `child.test.ts`)

Infra / harness:

- [ ] CI: add `npm run test:tz` to `.github/workflows/deploy.yml` `test` job (currently runs `npm test` only — the fixture suite's whole point is the non-EU TZ run)
- [ ] Extend the `vi.mock('../api/config', …)` factory in the existing `*.flows.test.tsx` files to include `listYearConfigs`, `upsertYearConfig`, `renameParent`

Framework install: none — Vitest + jsdom + `test:tz` all in place from Phases 1–2.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| `upsertYearConfig` / `renameParent` against a live PocketBase | CONF-01/02, parent rename | Flows tests mock the `src/api/config` seam; the real duplicate-year index behaviour and `parents.updateRule` at runtime are not exercised by automated tests | Against local `127.0.0.1:8090`: save a 2027 limits row twice rapidly (expect one row, no error surfaced); rename a parent and confirm the grid + `/log` picker update |
| 375px visual / copy pass on the grid, near/at/over treatments, not-legal-advice note | QUOTA-03, CONF-04, ALERT-01/02 | Layout and colour treatment are visual judgments | Load Overview at 375px width with fixture data at ok / near / at_limit / over; confirm both meters legible and the not-legal-advice note is present verbatim |
| Cross-device propagation of a limits edit | CONF-01/02 | Needs two clients + live server (blocked on the same infra gap as Phase 1/2 UAT) | Edit limits on device A, confirm device B reflects it after refetch |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `npm run test:tz` wired into CI
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
