---
phase: 04
slug: home-screen-app-offline-viewing-year-summary
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-09-13
---

# Phase 04 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 4.1.11 + @testing-library/react 16.3.3 + jsdom 29.1.1 |
| **Config file** | `vite.config.ts` (`test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }`) |
| **Quick run command** | `npm run test -- <path>` |
| **Full suite command** | `npm run test` and `npm run test:tz` (America/Los_Angeles pass) |
| **Estimated runtime** | ~5 seconds (current suite; grows with Phase 4 additions) |

---

## Sampling Rate

- **After every task commit:** Run `npm run test -- <touched files>`
- **After every plan wave:** Run `npm run test` (full suite) + `npm run test:tz`
- **Before `/gsd-verify-work`:** Full suite green, plus the manual real-device checklist below
- **Max feedback latency:** ~10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 04-TBD | TBD | TBD | PWA-01 | — | Manifest fields present and correct in built output | unit (guard-style, reads built `dist/manifest.webmanifest`) | `npx vitest run src/guards/pwaManifest.test.ts` | ❌ W0 | ⬜ pending |
| 04-TBD | TBD | TBD | PWA-01 | — | Real install to Android + real iPhone, incl. iOS re-login | manual-only | — (physical devices) | n/a | ⬜ pending |
| 04-TBD | TBD | TBD | PWA-02 | — | Renders last-synced data from IndexedDB cache when offline | component/flow (jsdom + fake-indexeddb or mocked persister) | `npx vitest run src/routes/Overview.flows.test.tsx` (extended) | ❌ W0 | ⬜ pending |
| 04-TBD | TBD | TBD | PWA-03 | — | Every mutation control disabled when offline | unit + component | `npx vitest run src/hooks/useOnlineStatus.test.ts` | ❌ W0 | ⬜ pending |
| 04-TBD | TBD | TBD | PWA-04 | — | `NetworkFirst` runtime-caching present in built service worker | unit (guard-style, string/regex check against generated `sw.js`) | `npx vitest run src/guards/pwaManifest.test.ts` | ❌ W0 | ⬜ pending |
| 04-TBD | TBD | TBD | PWA-04 | — | Deployed update picked up silently on next open | manual-only (two real deploys) | — | n/a | ⬜ pending |
| 04-TBD | TBD | TBD | EXP-01 | — | `buildYearSummary` groups entries correctly per child/year | unit | `npx vitest run src/lib/yearSummary.test.ts` | ❌ W0 | ⬜ pending |
| 04-TBD | TBD | TBD | EXP-02 | — | `window.print()` usable in iOS standalone mode | manual-only, real device | — | n/a | ⬜ pending |
| 04-TBD | TBD | TBD | EXP-02 | — | `navigator.share()` fallback fires with correct text payload | component (mock `navigator.share`) | `npx vitest run src/routes/YearSummary.flows.test.tsx` | ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*
*Task IDs are TBD — the planner fills in real plan/wave/task identifiers when PLAN.md files are written; this table's requirement→test mapping is the contract those tasks must satisfy.*

---

## Wave 0 Requirements

- [ ] `src/guards/pwaManifest.test.ts` — asserts `dist/manifest.webmanifest` has required fields (name, icons incl. maskable, `display: standalone`, `start_url`) and that the generated service worker contains a `NetworkFirst`-style runtime-caching entry for navigation requests; covers PWA-01/PWA-04's automatable half
- [ ] `src/hooks/useOnlineStatus.test.ts` — covers PWA-03
- [ ] `src/lib/yearSummary.test.ts` — covers EXP-01
- [ ] `src/routes/YearSummary.flows.test.tsx` — covers EXP-02's `navigator.share` fallback path
- [ ] Framework install: none — Vitest/Testing Library/jsdom already fully configured, no new test-framework dependency needed

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|--------------------|
| Real install to Android + real iPhone home screen, including iOS re-login | PWA-01 | Requires physical Android and iOS devices; no install API to simulate in CI | Install on both devices, confirm icon/name, confirm iOS re-login flow after install |
| Airplane-mode offline view shows last-synced overview/history with staleness banner | PWA-02 | Requires a real device/network toggle, not simulable reliably in jsdom | Put phone in airplane mode, open installed app, confirm banner + last data |
| Deployed update picked up silently on next open | PWA-04 | Requires two real sequential deploys to observe the swap | Deploy build A, install, deploy build B, reopen app, confirm build B loaded with no prompt |
| `window.print()` produces a usable result in iOS standalone mode | EXP-02 | Documented iOS-standalone-specific reliability risk (Pitfall 4 in 04-RESEARCH.md) — not reproducible in jsdom or desktop Safari | From the home-screen-installed app on a real iPhone, trigger year-summary print, confirm output is usable |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
