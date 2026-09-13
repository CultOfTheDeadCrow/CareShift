# Phase 4: Home-Screen App, Offline Viewing & Year Summary - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-09-13
**Phase:** 4-home-screen-app-offline-viewing-year-summary
**Areas discussed:** Offline & staleness indicator, Update rollout behavior, Install prompt UX

---

## Offline & staleness indicator

| Option | Description | Selected |
|--------|-------------|----------|
| Persistent top banner, app-wide | One banner on every screen while offline; simplest, matches ROADMAP's "labelled as offline" criterion literally | ✓ |
| Per-screen note only on Overview/History | Smaller inline note on synced-data screens only; less visible when navigating | |

**User's choice:** Persistent top banner, app-wide

| Option | Description | Selected |
|--------|-------------|----------|
| Relative + exact on tap | "Last synced 4 minutes ago" by default, exact date/time on tap/tooltip | ✓ |
| Always show exact timestamp | "Last synced 13 Sep, 08:42" shown plainly at all times | |

**User's choice:** Relative + exact on tap

| Option | Description | Selected |
|--------|-------------|----------|
| No — disappears the instant navigator.onLine flips true | Pure function of connectivity state, matches existing Login.tsx pattern | ✓ |
| Briefly show "back online, refreshing…" | ~2s transition toast confirming reconnection | |

**User's choice:** No — disappears instantly, no transition toast
**Notes:** Reuses the existing `navigator.onLine` + status-mapping pattern already in `src/routes/Login.tsx`.

---

## Update rollout behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Silent auto-update on next open | vite-plugin-pwa `registerType: 'autoUpdate'`, no prompt at all — matches CLAUDE.md guidance | ✓ |
| Lightweight "updated — refresh" toast | Background download + dismissible manual-refresh toast | |

**User's choice:** Silent auto-update on next open

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, once, on first install | `onOfflineReady()` fires a one-time "works offline now" toast | ✓ |
| No toast at all | Skip entirely, no confirmation offline viewing is ready | |

**User's choice:** Yes, once, on first install

---

## Install prompt UX

| Option | Description | Selected |
|--------|-------------|----------|
| Custom button | Capture `beforeinstallprompt`, CareShift's own "Add to home screen" CTA | ✓ |
| Rely on browser's native prompt | No custom UI, whatever the browser surfaces | |

**User's choice:** Custom button
**Notes:** User asked "how is iOS handled?" as a follow-up — clarified that iOS Safari never fires `beforeinstallprompt` at all (no install API exists there under any approach), so iOS necessarily uses a different mechanism (see below). User confirmed this platform split matched their intent by proceeding.

| Option | Description | Selected |
|--------|-------------|----------|
| One-time dismissible banner on first visit | Detect iOS Safari + not-standalone, show once, matches CLAUDE.md's exact recommendation | ✓ |
| Persistent note in Settings only | No banner, instructions live in Settings only | |

**User's choice:** One-time dismissible banner on first visit

| Option | Description | Selected |
|--------|-------------|----------|
| Yes — always available in Settings too | Dismissed banner/button still has a permanent Settings home | ✓ |
| No — dismissed means gone | Only recovery is browser chrome or external instructions | |

**User's choice:** Yes — always available in Settings too

---

## Claude's Discretion

- Exact visual placement/styling of the banner/button/toast within the existing design-token system.
- Relative-time formatting approach for "Last synced X ago" (date-fns available).
- Year-summary export format (EXP-01/02) — not discussed this session; deferred to research/planning.

## Deferred Ideas

- Year-summary export format (EXP-01/02): in-browser printable view vs. downloaded file (CSV/PDF) vs. Web Share API — genuinely open, not scope creep, just not covered in this discussion pass.
