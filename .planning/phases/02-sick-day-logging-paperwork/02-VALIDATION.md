---
phase: 2
slug: sick-day-logging-paperwork
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-09-02
---

# Phase 2 — Validation Strategy

> State B reconstruction. Phase 2 executed before Nyquist validation was enabled.
> The project's standing "no React component-test harness" decision has been
> REVERSED by the user for the seven rendered-UI flows in `.planning/WINDOWS.md`
> #5–#11 (02-VERIFICATION.md `human_verification`). This document records the
> harness install and the automated coverage now in place.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest 4.1.11 (jsdom) + @testing-library/react 16.x / jest-dom 6.x / user-event 14.x (added by this validation) |
| **Config file** | `vite.config.ts` `test` block (`environment: 'jsdom'`, `setupFiles: ['./src/test/setup.ts']`) |
| **Quick run command** | `VITE_PB_URL=http://127.0.0.1:8090 npx vitest run src/routes/Log.flows.test.tsx src/routes/History.flows.test.tsx` |
| **Full suite command** | `VITE_PB_URL=http://127.0.0.1:8090 npx vitest run` (plus `npm run test:tz`, `npm run lint`, `npm run build`) |
| **Estimated runtime** | ~2 s component tests; ~3 s full suite |

`VITE_PB_URL` must be exported in the shell — `src/platform/env.ts` throws at
import without it and `.env*` writes are blocked.

---

## Sampling Rate

- **After every task commit:** `VITE_PB_URL=http://127.0.0.1:8090 npx vitest run src/routes/Log.flows.test.tsx src/routes/History.flows.test.tsx`
- **After every plan wave:** `VITE_PB_URL=http://127.0.0.1:8090 npx vitest run` + `npm run test:tz`
- **Before `/gsd-verify-work`:** full suite + lint + build green
- **Max feedback latency:** ~5 s

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| W0 | — | 0 | harness | — | component-test harness installed, jsdom + jest-dom wired, `cleanup()` after each test | infra | `npm run build` | ✅ `src/test/setup.ts` | ✅ green |
| #5 | 02-01 | — | LOG-01, LOG-02, LOG-08 | — | create → single-day episode persists and renders as the newest `/history` row with formatted range + "1 day" | component | `npx vitest run src/routes/Log.flows.test.tsx -t "WINDOWS #5"` | ✅ | ✅ green |
| #6 | 02-02 | — | LOG-05 | — | cross-year range shows the split-instruction message; Save inert; **no create mutation fired** | component | `npx vitest run src/routes/Log.flows.test.tsx -t "WINDOWS #6"` | ✅ | ✅ green |
| #7 | 02-02 | — | LOG-07 | — | delete mutation rejects → confirm dialog stays open with the delete-failure copy; no success navigation | component | `npx vitest run src/routes/Log.flows.test.tsx -t "WINDOWS #7"` | ✅ | ✅ green |
| #8 | 02-02 | — | LOG-06, LOG-09 | — | edit patch covers every changed field; reopen pre-fills all persisted values; same-child overlap under the other parent warns (primary confirm names parent/child/range) and still saves; different child → no dialog | component | `npx vitest run src/routes/Log.flows.test.tsx -t "WINDOWS #8"` | ✅ | ✅ green |
| #9 | 02-01, 02-03 | — | LOG-08 | — | narrow by each of the 3 selects (list stays correct + newest-first); no-match → "No sick days match these filters." + working Clear filters; zero episodes → never-logged empty state with primary button | component | `npx vitest run src/routes/History.flows.test.tsx -t "WINDOWS #9"` | ✅ | ✅ green |
| #10 | 02-02, 02-03 | — | DOC-03 | — | status change from the sheet, edit mutation rejects → radio + row badge revert to last saved value, update-failure copy shows, sheet stays open | component | `npx vitest run src/routes/History.flows.test.tsx -t "WINDOWS #10"` | ✅ | ✅ green |
| #11 | 02-03 | — | LOG-10 | — | Overview "Log sick day" → create form with today prefilled; last-used cache → child + parent visibly pre-selected; save → edit view + saved banner; archived cached child → no pre-selection | component | `npx vitest run src/routes/Log.flows.test.tsx -t "WINDOWS #11"` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Full component run: **13 tests / 2 files, all green.** Full project suite: **27 files
/ 228 tests** (215 pre-existing + 13 new), green under host TZ and
`TZ=America/Los_Angeles`. `npm run lint` clean, `npm run build` clean.

---

## Wave 0 Requirements

- [x] `npm i -D @testing-library/react @testing-library/jest-dom @testing-library/user-event` — resolved and installed (21 packages, network available)
- [x] `src/test/setup.ts` — imports `@testing-library/jest-dom/vitest`, runs `cleanup()` after each test
- [x] `vite.config.ts` `test.setupFiles` added, `environment: 'jsdom'` kept
- [x] `src/routes/Log.flows.test.tsx` — flows #5, #6, #7, #8, #11
- [x] `src/routes/History.flows.test.tsx` — flows #9, #10

PocketBase is mocked at the `src/api/` seam (`vi.mock('../api/entries' | '../api/children' | '../api/config')`) — no new import of the `pocketbase` SDK, so the `eslint no-restricted-imports` fence stays intact. Components are wrapped in a test `QueryClient` (`retry: false`) + `MemoryRouter` (react-router-dom v7).

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| A logged/edited episode and a status change propagate to the other parent's phone | SC1 tail clause | No deployed multi-device environment (same deferral as Phase 1 truths 19–21); mechanism (`refetchOnWindowFocus` + `refetchOnMount` + `staleTime 0` + `invalidateQueries` on every mutation) is wired in `useEntries`/`useEntryMutations` | Two signed-in devices on one backend: log on A, foreground B; edit a field on B, return to A; change a status on A, foreground B — every change crosses after a focus refetch, no manual reload |
| No phase copy frames a figure as a legal entitlement / insurance guarantee | LOG-03 (judgment prohibition) | Judgment-tier; LLM-judge verdict is non-authoritative | Read the EntryForm disclaimer, `dayCountLabel` output, and all Phase 2 copy — confirm nothing implies legal advice or an insurance guarantee |
| The overlap warning never shames or blocks | LOG-09 (judgment prohibition) | Judgment-tier; non-authoritative judge verdict | Confirm the overlap dialog confirm is the PRIMARY "Save anyway", body only *suggests* editing, Save is never disabled — no days-used / guilt / loss-aversion framing |
| Quick-log never silently assigns a child/parent | LOG-10 (judgment prohibition) | Judgment-tier; non-authoritative judge verdict | Confirm pre-filled controls are always rendered visible and changeable and nothing auto-saves (partly covered automatically by #11, but the "silent assignment" judgment stays human) |
| Visual / UI-SPEC copy pass on a 375px viewport | all Phase 2 surfaces | Visual/interaction/copy judgement (type scale, 44px targets, 16px inputs, StatusBadge treatments, StatusSheet slide-up + reduced-motion, focus-trap/Escape/backdrop, character-for-character contract strings) | Follow 02-VERIFICATION.md `human_verification` final row |

The seven WINDOWS flows #5–#11 that were previously manual-only are now **automated** (this document). Their broken-window ledger entries can be marked fixed.

---

## Validation Sign-Off

- [x] All seven target flows have a green automated component test
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers the harness install (packages resolvable, installed)
- [x] No watch-mode flags (`vitest run`)
- [x] Feedback latency < 5s
- [x] `nyquist_compliant: true` set in frontmatter
- [x] Implementation files unchanged (only `vite.config.ts` test block + new `src/test/` and `src/routes/*.flows.test.tsx`)

**Approval:** approved 2026-09-02
