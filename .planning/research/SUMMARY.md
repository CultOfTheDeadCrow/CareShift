# Project Research Summary

**Project:** CareShift (German Kinderkrankentage Quota Tracker)
**Domain:** Offline-capable installable PWA for shared-login household tracking of legally-scoped annual quota
**Researched:** 2026-08-27
**Confidence:** HIGH on stack, features, and pitfalls; MEDIUM on final framework choice (React vs Svelte taste call)

---

## Executive Summary

CareShift is a purpose-built household quota tracker for German Kinderkrankentage (paid sick-day entitlements for children). The product solves a real problem — two parents need to know how many paid child-sick-days they have collectively remaining, per child, per parent, and combined — and must track paperwork compliance (doctor's notes, insurance submissions). The domain is simple CRUD with one aggregation: group entries by year/parent/child, compare to per-year legal limits, emit alerts.

The recommended approach is a **React 19 + Vite SPA backed by Supabase (free tier) + Cloudflare Pages + TanStack Query for client-side caching**. This stack is zero-cost, requires no API code to maintain, and gives offline viewing (cache-for-viewing only, not offline writes) almost for free. The critical differentiator is **year-scoped configurable limits** — German law has changed these numbers annually and will change again in 2027, so hard-coded `15` and `35` values create an emergency-deploy risk.

The top risks are date handling (timestamps vs. date-only, year-spanning ranges, DST day-count arithmetic) and the auth model (shared login across two devices must not log one out when the other logs in). Both are resolved by deliberate early choices in the data model and auth config. The research flags 18 specific pitfalls; the first 7 are critical and must be designed-in during P1–P3.

---

## Key Findings

### Recommended Stack

**Frontend:** React 19 + Vite 8 + TypeScript 5.9+, chosen for the largest Capacitor/Supabase/PWA ecosystem. TanStack Query 5 handles server-state caching and offline viewing via persisted IndexedDB cache. vite-plugin-pwa (Workbox 7) generates the PWA manifest, app-shell precache, and update flow. Tailwind CSS 4 (optional) for fast mobile UI. date-fns 4 for calendar-year scoping and date math.

**Backend:** Supabase free tier (Postgres + Auth + auto-generated REST API). No API code to write or maintain. Shared email+password account with Supabase Auth + Row-Level Security (RLS). Single shared login avoids multi-user auth complexity; both parents enter the same credentials once per phone, and `persistSession: true` keeps them logged in.

**Hosting:** Cloudflare Pages for the static `dist/` (unlimited bandwidth, no cold pause, free). GitHub Actions weekly cron → Supabase REST call to prevent the ~7-day free-tier project pause.

**Offline:** Service worker precaches the app shell; TanStack Query + IndexedDB persists last-synced data for read-only viewing. No offline writes, no sync engine — writes require connectivity (MVP requirement is "usable offline **for viewing**").

**Capacitor escape hatch (add later, not now):** Wraps the existing static `dist/` with near-zero changes once routing is history-based and all API calls use absolute Supabase URLs.

### Expected Features

**Launch with (v1):**
- Shared login + server-side data + multi-device sync (the household sees one truth)
- Manage children (name, birthdate) — needed before logging; drives age-12 cutoff
- **Year-scoped configurable limits** — default 15/child/parent, 35 per-parent cap; must be per-year to survive German law changes without data corruption
- Log a sick day (child, parent, date range; expands to individual day rows); backfill via past dates
- Edit/delete entries with standard CRUD
- Per-parent, per-child balance display (used / remaining / limit)
- Combined household overview (children × parents matrix + per-parent cap row)
- Doctor's-note status + submission status per entry (pending / received)
- "Needs attention" list on home screen: entries missing paperwork, parents approaching limits
- Near-limit and near-cap visual alerts (configurable threshold, default ≤3 days)
- Installable PWA with offline viewing and install prompt
- Disclaimer: "Each logged day counts as one; weekends/holidays not excluded; not legal advice"

**Add after v1 validation (v1.x):**
- Age-12 aging-out countdown / eligibility window display
- Export / printable per-child summary for insurance claim
- Web Push notifications for paperwork reminders (optional, in-app state is primary)
- "Reimbursed" status (third paperwork state)

**Defer (v2+):**
- Offline logging with conflict resolution (adds 5–10× complexity for low-frequency users)
- Day-transfer-between-parents modelling (rare legal edge case, deferred)
- Projection / "at this rate" hints (needs ≥1 year of history)

### Architecture Approach

Single-repository, client + server + shared types. Strict component layering ensures the `api/` module stays framework-agnostic so Capacitor or a framework swap costs only one file.

**Client:** SPA with routes (overview, log entry, children, settings), presentational components, data hooks (TanStack Query wrappers), and the portable `api/` module. No `fetch()` outside `api/`; all network I/O is isolated.

**Server:** One thin JSON API (Hono / Fastify / Express) + SQLite. Four resources: `children`, `entries`, `settings`/`year_configs`, `summary`. Counts are **computed on every read** via `GROUP BY`; no stored counters (dataset is tiny, stored counters drift).

**Offline strategy:** Precache app shell + Workbox runtime caching for API GETs (network-first). TanStack Query cache → IndexedDB. Mutation queue or offline writes out of scope for MVP. Disabled submit button + offline banner when disconnected.

**Conflicts:** Last-write-wins at row level + `updated_at` timestamp. Optional stale-edit guard (409 if another parent edited it). Change log or `updatedBy`/`deletedAt` tracked for audit.

### Critical Pitfalls — Prevention Strategy

1. **Date range spanning New Year assigned to a single year** — Dec 28 → Jan 2 entry counted entirely against 2025 or 2026, understating one year's quota. **Avoid:** Store/count by individual calendar dates, not ranges; explode every range and bucket each date by its own year. Test: 30 Dec → 2 Jan = 2 days each year.

2. **Sick dates stored as timestamps instead of calendar dates** — 2026-01-01 as `T00:00:00Z`, server in UTC, parents in Germany (UTC+1/2), renders as Dec 31 — day silently migrates. **Avoid:** Date-only columns and strings (DB `DATE` type, API transports `"YYYY-MM-DD"`). Test with `TZ=America/Los_Angeles` to catch drift.

3. **Off-by-one in "days used vs. remaining"** — Inclusive vs. exclusive range confusion, `remaining < 3` misses alerts at boundaries. **Avoid:** One pure `usedDays(parent, child, year)` function, inclusive endpoints, `remaining = max(0, limit - used)`. Test: used = limit-1/limit/limit+3.

4. **Hard-coded 15 / 35 limits** — German law changes almost yearly; hard-coded values require emergency deploys; retroactively mutable settings silently corrupt historical counts. **Avoid:** Year-scoped config rows `{year, perChildLimit, perParentCap}`. No literals in code.

5. **Annual reset job that zeros counters** — Scheduled task on 1 Jan resets state; if app isn't opened or job misfires, history is lost. **Avoid:** Never store counters. Derive on read from `WHERE year = ?`. "Reset" is a non-event.

---

## Implications for Roadmap

Research suggests a **6-phase structure**, ordered to prevent pitfalls and avoid blocking on dependencies:

### Phase 1: Data Model & Shared Auth
**Rationale:** Everything depends on this. Date/timezone/limits decisions reverse expensively later. Shared auth (not per-user) must be wired from day one.

**Delivers:**
- SQLite schema: `children` (with `birth_date`), `entries` (DATE columns, `day_count` generated, `year` indexed), `year_configs` (year-scoped limits), `parents` (two rows), `settings` (singleton)
- Supabase project + shared email+password auth + RLS
- Multi-device session support (both parents stay logged in)
- API skeleton + shared zod schemas in `shared/`

**Avoids:** Pitfalls 2 (timestamps), 5 (hard-coded limits), 17 (auth recovery)

**Research flags:** Decide recovery mechanism up front (recovery email, saved code, or explicit "no recovery"). Document the choice before P1 completes.

---

### Phase 2: Children CRUD & Logging Foundation
**Rationale:** Simplest resource; proves the stack end-to-end. Then layer logging validation on top.

**Delivers:**
- Add/edit/archive children; display "eligible through <12th birthday>" or "aged out"
- Log a sick day (child, parent, start/end date; multi-day expands to day rows)
- Edit/delete entries with CRUD
- Client-generated UUIDs for idempotency
- Zod validation: date ranges, same-year CHECK, child eligibility by birthdate, overlap warning

**Uses:** TanStack Query hooks for mutations + optimistic updates

**Avoids:** Pitfalls 7 (age-12 cutoff), 1 & 12 (year-spanning ranges and overlaps)

**Research flags:** None; CRUD + validation are standard patterns.

---

### Phase 3: Quota Engine & Year Scoping
**Rationale:** The core value. Aggregation logic is pure and testable. Most pitfalls live here.

**Delivers:**
- `GET /api/summary?year=YYYY` endpoint returning the full matrix: per-parent totals, per-child-per-parent balances, alerts, reminders
- Pure-function aggregation (group entries by year/parent/child, compare to limits, emit alerts)
- Counts derived on read (no stored totals)
- Alerts: approaching per-child limit, approaching per-parent cap
- Reminders: missing doctor's note, not submitted
- Heavy test fixtures: year-spanning entries, DST boundaries, boundary cases (used = limit-1/limit/limit+3)

**Implements:** `server/summary.ts` aggregation (single source of truth for quota logic)

**Avoids:** Pitfalls 1 (year-spanning ranges), 3 (DST off-by-one), 4 (off-by-one remaining), 6 (stored counters), 13 (model clarity)

**Research flags:** Core logic is simple (`GROUP BY` + thresholds); test-driven development is non-negotiable. Heavy fixture-based testing prevents downstream firefighting.

---

### Phase 4: Overview & Alerts UI + Settings
**Rationale:** Surfaces core value. Implements the differentiator (paperwork reminders and alerts).

**Delivers:**
- Overview screen: per-child × per-parent matrix, both limits shown, "needs attention" list
- Entry history with year/child/parent filters
- Settings screen: per-year limit overrides (for 2027 and beyond)
- Alert/reminder banners with thresholds
- Offline indicator + "last synced" timestamp
- Disclaimer: "Each logged day counts as one; not legal advice"

**Implements:** Overview, Entries, Settings routes; client renders server-emitted alerts (no re-deriving quota)

**Avoids:** Pitfalls 13 (model clarity in UI), 15 (push as primary), 16 (alert re-evaluation)

**Research flags:** UX for dual limits (per-child + per-parent cap) benefits from early user feedback. Default threshold ≤3 days; may need tuning.

---

### Phase 5: PWA Shell & Offline Viewing
**Rationale:** Do after core is stable; shell being precached should be the finished product.

**Delivers:**
- vite-plugin-pwa + Workbox `generateSW` manifest + precache
- App-shell precache (JS/CSS/icons/manifest)
- Service worker: `index.html` network-first, API GET requests network-first with cache fallback
- TanStack Query cache → IndexedDB persistence
- PWA install: Android `beforeinstallprompt` button; iOS manual instructions
- Auto-update + on-next-load
- Offline mutation handling: disable submit, show "offline" banner
- Revisioned asset hashes so v2 invalidates v1 in the field

**Uses:** vite-plugin-pwa 1.3 + Workbox 7, @tanstack/react-query-persist-client + idb-keyval

**Avoids:** Pitfalls 8 (stale app shell), 9 (iOS IndexedDB eviction), 14 (iOS install prompt)

**Research flags:** iOS real-device testing non-negotiable. Verify update flow: deploy v1 → install → deploy v2 → verify client updates.

---

### Phase 6: Polish & Hardening (Optional)
**Rationale:** Last; after core is stable. Includes multi-device session recovery and year-switcher UX.

**Delivers:**
- Year switcher UI (view prior years)
- Child aged-out handling in Overview (grayed-out, "aged out <date>")
- Stale-edit 409 warning (client shows "other parent changed this")
- Empty-state / first-run onboarding
- Error boundary + offline error handling
- Session recovery: "sign out all devices" action, recovery email flow
- "Looks done but isn't" checklist items: boundary math, DST, TZ, PWA update, iOS install, offline-write safety, two-device sync, duplicates, alert lifecycle, recovery documentation

**Avoids:** Pitfalls 14 (auth recovery), 17 (multi-device session handling)

---

### Phase Ordering Rationale

**Critical path:** P1 → P2/P3 (parallel) → P4 → P5

- **P1 is a strict prerequisite.** Data model mistakes are expensive to reverse.
- **P2 & P3 can run in parallel** but both must finish before P4 (Overview needs the summary endpoint + child list).
- **P4 surfaces core value** once the model is locked.
- **P5 is last** because the shell being precached should be finished and tested.
- **P6 is optional polish**, scheduled flexibly. Deferring offline writes (Phase 6+) until user research validates the need keeps MVP scope tight.

**Pitfall coverage by phase:**
- P1: Pitfalls 2, 5, 17, 18 (data types, limits, auth, privacy)
- P2: Pitfalls 1, 7, 12 (year-spanning, age-12, overlap)
- P3: Pitfalls 1, 3, 4, 6 (year boundaries, DST, off-by-one, no stored counters)
- P4: Pitfalls 13, 15, 16 (model clarity, alerts as derived state)
- P5: Pitfalls 8, 9, 14 (app-shell updates, iOS safety)

### Research Flags

**Needs deeper planning / research during phase work:**
- **Phase 1:** Finalize recovery mechanism (recovery email vs. saved code vs. explicit "no recovery"). Security implications affect all subsequent auth work.
- **Phase 3:** Test-driven aggregation logic. Fixture library for year-spanning, DST, timezone edge cases is essential; plan extra time here.
- **Phase 4:** UX validation for dual limits (per-child + per-parent cap). Early user feedback on whether 2×2 matrix or alternative layout is intuitive.
- **Phase 5:** iOS real-device testing is non-negotiable. Allocate time for install flow, storage eviction scenarios, update verification.

**Standard patterns (skip research-phase):**
- **Phase 2:** CRUD + zod validation — well-documented, industry-standard.
- **Phase 6:** Error boundaries, offline indicators, year switcher — known patterns.

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| **Stack** | HIGH | All package versions verified live on npm (2026-08-27); stack is industry-standard for PWAs. React over Svelte is a taste call, but both work; React recommended for ecosystem size and copy-paste Capacitor/Supabase guides. |
| **Features** | HIGH | German legal rules (15/35 for 2024–2026, reversion in 2027) verified against BMG + Krankenkasse sources. MVP definition is crisp and well-sourced. Comparable PTO-tracker landscape reviewed. |
| **Architecture** | HIGH | Standard SPA patterns (layered components, portable API seam, computed aggregation). Simple CRUD + one SQL `GROUP BY`. No novel challenges; payoff is simplicity and testability. |
| **Pitfalls** | HIGH | Date/timezone pitfalls (1–3) are classic and well-documented. Limit-mutability (5) is specific to German legal churn. iOS constraints (14, 15) verified against Apple Developer Forums. Offline-sync complexity (Pitfall 10+) sourced from real offline-first architecture articles. |
| **Phase Structure** | MEDIUM-HIGH | Suggested phases are logical and grounded in dependencies and pitfall prevention. Phase 6 deferral of offline writes is strong recommendation but depends on real user validation during build. |

**Overall confidence:** HIGH

### Gaps to Address During Planning

1. **iOS real-device testing:** P5 must include live testing on an iPhone. Secure device + account before P5 begins.

2. **Recovery mechanism finalization:** P1 must decide: recovery email, saved recovery code, or explicit "no recovery — re-provision." Document the choice and test it.

3. **Threshold tuning:** P4 defaults alert threshold to ≤3 days. User feedback may shift this; allow settings override in Phase 4 itself, not later.

4. **Capacitor readiness:** Research confirms Capacitor 8.x wraps Vite `dist/` with minimal changes if routing/auth are Capacitor-compatible. Verify during P1/P2 (absolute Supabase URLs, history routing, no cross-origin assumptions).

5. **Year-boundary test suite:** P3 aggregation logic requires heavy fixture-based testing. Plan 40–50% of P3 effort on the test suite: year-spanning entries, DST transitions (29 Mar & 25 Oct 2026), empty years, child-aging-out mid-year, boundary math (used = limit-1/limit/limit+3).

---

## Sources

### Primary (HIGH confidence)

- **STACK.md:** npm registry live versions (2026-08-27); Supabase/Capacitor/vite-plugin-pwa official docs; TypeScript 5.9.x vs. 7.0.x compatibility
- **FEATURES.md:** BMG (Bundesministerium für Gesundheit) Kinderkrankengeld FAQ; Die Techniker (TK), energie-BKK, fokus-sozialrecht.de confirming 15/35 for 2024–2026; Haufe on Muster 21 form change (1 Jul 2024); against-hartz.de on 2027 reversion plan
- **ARCHITECTURE.md:** TanStack Query official docs + offline persistence patterns; vite-plugin-pwa / Workbox guidance; SQLite WAL mode + generated columns
- **PITFALLS.md:** iOS PWA storage (7-day eviction) from Apple Developer Forums threads; German legal pitfalls sourced from BMG + Krankenkasse FAQs; Workbox precache-revisioning standard practice; offline-sync conflict patterns from dev.to + medium.com

### Secondary (MEDIUM confidence)

- Comparable PTO-tracker feature landscape (Vacation Tracker, Day Off) from People Managing People software review
- Offline-first architecture patterns (last-write-wins, field-level merge, tombstones, idempotency) from multiple blog posts and RFC-style articles

---

*Research completed: 2026-08-27*
*Ready for roadmap creation: yes*
