---
schema_version: 1
open_count: 2
waived_count: 1
fixed_count: 9
total_count: 12
last_updated: 2026-09-13T06:22:36.878Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | todo | src/routes/Overview.tsx |  | Go to Children link targets /children, a route plan 01-03 adds — no-match state until then | fixed |  | 2026-08-29T11:51:42.778Z | 2026-08-29T12:14:57.827Z |
| 2 | 01 | unrun-verify | src/routes/Children.tsx |  | WR-01/WR-03 rendered behaviour (list survives failed refetch; no stale save error) needs manual UAT — no React component-test harness | open |  | 2026-08-29T18:58:34.398Z |  |
| 3 | 01 | unrun-verify | src/lib/queryClient.ts |  | WR-02 end-to-end cross-tab 401 redirect to /login needs manual browser UAT | open |  | 2026-08-29T18:58:34.502Z |  |
| 4 | 01 | deviation | scripts/verify-auth-lock.sh |  | Check C (rate-limit 429 burst) only runs against a live PocketBase; VPS re-run still pending in the follow-up infra plan | waived | Not a broken window: Check C runs and PASSES locally and is committed/re-runnable; VPS re-run is already tracked as a Phase 01 blocker in STATE.md | 2026-08-29T19:59:48.926Z | 2026-08-29T20:00:14.441Z |
| 5 | 02 | unrun-verify | src/routes/History.tsx |  | Log to History rendered flow (save an episode, see it as the newest row with formatted range + day count) needs manual UAT — no React component-test harness; batched to end-of-phase human_verify_mode | fixed |  | 2026-09-02T10:28:53.933Z | 2026-09-02T14:44:49.231Z |
| 6 | 02 | unrun-verify | src/components/EntryForm.tsx |  | Cross-year no-request check: in create mode entering first day 2026-12-20 and last day 2027-01-03 shows the cross-year message under the date block, leaves Save inert, and produces no network request (dev-server, batched to end-of-phase) | fixed |  | 2026-09-02T10:49:45.143Z | 2026-09-02T14:44:55.891Z |
| 7 | 02 | unrun-verify | src/routes/Log.tsx |  | Delete-failure dialog check: with PocketBase stopped, confirming delete leaves the dialog open and shows the delete-failure copy inside it (dev-server, batched to end-of-phase) | fixed |  | 2026-09-02T10:49:52.336Z | 2026-09-02T14:44:55.982Z |
| 8 | 02 | unrun-verify | src/routes/Log.tsx |  | Edit + overlap round-trip: open a saved episode from /history, change child/parent/both dates/both statuses/note, save, reopen and confirm persistence; then log an overlapping episode for the same child under the other parent and confirm the primary-button warning names the other parent/child/range and still saves; a different child on the same dates shows no dialog (dev-server, batched to end-of-phase) | fixed |  | 2026-09-02T10:49:52.438Z | 2026-09-02T14:44:56.073Z |
| 9 | 02 | unrun-verify | src/routes/History.tsx |  | History filter + empty-state flow in the browser (narrow by each control, no-match line + Clear filters link, never-logged empty state) needs manual UAT — no component-test harness | fixed |  | 2026-09-02T11:13:22.635Z | 2026-09-02T14:44:56.169Z |
| 10 | 02 | unrun-verify | src/routes/History.tsx |  | Inline status write revert-on-failure: with PocketBase stopped, a status change from the sheet reverts the radio + row badge and shows the update-failure copy with the sheet still open — dev-server, batched to end-of-phase | fixed |  | 2026-09-02T11:13:29.430Z | 2026-09-02T14:44:56.262Z |
| 11 | 02 | unrun-verify | src/routes/Log.tsx |  | Quick-log two-tap flow: Overview 'Log sick day' -> today prefilled + last-used child/parent -> save -> lands on edit view with the saved-confirmation banner; archived cached child yields no pre-selection — dev-server, batched to end-of-phase | fixed |  | 2026-09-02T11:13:29.515Z | 2026-09-02T14:44:56.355Z |
| 12 | 03 | unrun-verify | scripts/verify-config-writes.sh |  | 03-05 Task 3 live probe blocked — no PocketBase reachable at VITE_PB_URL and no PB_SUPERUSER_EMAIL/PASSWORD in the environment; A4 (duplicate-year error shape) and A5 (parents display_name update rule) remain unproven live | fixed |  | 2026-09-13T06:11:52.410Z | 2026-09-13T06:22:36.878Z |

````json
[
  {
    "id": 1,
    "kind": "todo",
    "phase": "01",
    "file": "src/routes/Overview.tsx",
    "line": null,
    "description": "Go to Children link targets /children, a route plan 01-03 adds — no-match state until then",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-08-29T11:51:42.778Z",
    "resolved_at": "2026-08-29T12:14:57.827Z"
  },
  {
    "id": 2,
    "kind": "unrun-verify",
    "phase": "01",
    "file": "src/routes/Children.tsx",
    "line": null,
    "description": "WR-01/WR-03 rendered behaviour (list survives failed refetch; no stale save error) needs manual UAT — no React component-test harness",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-29T18:58:34.398Z",
    "resolved_at": null
  },
  {
    "id": 3,
    "kind": "unrun-verify",
    "phase": "01",
    "file": "src/lib/queryClient.ts",
    "line": null,
    "description": "WR-02 end-to-end cross-tab 401 redirect to /login needs manual browser UAT",
    "status": "open",
    "reason": "",
    "recorded_at": "2026-08-29T18:58:34.502Z",
    "resolved_at": null
  },
  {
    "id": 4,
    "kind": "deviation",
    "phase": "01",
    "file": "scripts/verify-auth-lock.sh",
    "line": null,
    "description": "Check C (rate-limit 429 burst) only runs against a live PocketBase; VPS re-run still pending in the follow-up infra plan",
    "status": "waived",
    "reason": "Not a broken window: Check C runs and PASSES locally and is committed/re-runnable; VPS re-run is already tracked as a Phase 01 blocker in STATE.md",
    "recorded_at": "2026-08-29T19:59:48.926Z",
    "resolved_at": "2026-08-29T20:00:14.441Z"
  },
  {
    "id": 5,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/History.tsx",
    "line": null,
    "description": "Log to History rendered flow (save an episode, see it as the newest row with formatted range + day count) needs manual UAT — no React component-test harness; batched to end-of-phase human_verify_mode",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T10:28:53.933Z",
    "resolved_at": "2026-09-02T14:44:49.231Z"
  },
  {
    "id": 6,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/components/EntryForm.tsx",
    "line": null,
    "description": "Cross-year no-request check: in create mode entering first day 2026-12-20 and last day 2027-01-03 shows the cross-year message under the date block, leaves Save inert, and produces no network request (dev-server, batched to end-of-phase)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T10:49:45.143Z",
    "resolved_at": "2026-09-02T14:44:55.891Z"
  },
  {
    "id": 7,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/Log.tsx",
    "line": null,
    "description": "Delete-failure dialog check: with PocketBase stopped, confirming delete leaves the dialog open and shows the delete-failure copy inside it (dev-server, batched to end-of-phase)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T10:49:52.336Z",
    "resolved_at": "2026-09-02T14:44:55.982Z"
  },
  {
    "id": 8,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/Log.tsx",
    "line": null,
    "description": "Edit + overlap round-trip: open a saved episode from /history, change child/parent/both dates/both statuses/note, save, reopen and confirm persistence; then log an overlapping episode for the same child under the other parent and confirm the primary-button warning names the other parent/child/range and still saves; a different child on the same dates shows no dialog (dev-server, batched to end-of-phase)",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T10:49:52.438Z",
    "resolved_at": "2026-09-02T14:44:56.073Z"
  },
  {
    "id": 9,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/History.tsx",
    "line": null,
    "description": "History filter + empty-state flow in the browser (narrow by each control, no-match line + Clear filters link, never-logged empty state) needs manual UAT — no component-test harness",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T11:13:22.635Z",
    "resolved_at": "2026-09-02T14:44:56.169Z"
  },
  {
    "id": 10,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/History.tsx",
    "line": null,
    "description": "Inline status write revert-on-failure: with PocketBase stopped, a status change from the sheet reverts the radio + row badge and shows the update-failure copy with the sheet still open — dev-server, batched to end-of-phase",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T11:13:29.430Z",
    "resolved_at": "2026-09-02T14:44:56.262Z"
  },
  {
    "id": 11,
    "kind": "unrun-verify",
    "phase": "02",
    "file": "src/routes/Log.tsx",
    "line": null,
    "description": "Quick-log two-tap flow: Overview 'Log sick day' -> today prefilled + last-used child/parent -> save -> lands on edit view with the saved-confirmation banner; archived cached child yields no pre-selection — dev-server, batched to end-of-phase",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-02T11:13:29.515Z",
    "resolved_at": "2026-09-02T14:44:56.355Z"
  },
  {
    "id": 12,
    "kind": "unrun-verify",
    "phase": "03",
    "file": "scripts/verify-config-writes.sh",
    "line": null,
    "description": "03-05 Task 3 live probe blocked — no PocketBase reachable at VITE_PB_URL and no PB_SUPERUSER_EMAIL/PASSWORD in the environment; A4 (duplicate-year error shape) and A5 (parents display_name update rule) remain unproven live",
    "status": "fixed",
    "reason": "",
    "recorded_at": "2026-09-13T06:11:52.410Z",
    "resolved_at": "2026-09-13T06:22:36.878Z"
  }
]
````
