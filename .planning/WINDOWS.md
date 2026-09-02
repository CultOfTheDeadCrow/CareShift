---
schema_version: 1
open_count: 3
waived_count: 1
fixed_count: 1
total_count: 5
last_updated: 2026-09-02T10:28:53.933Z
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
| 5 | 02 | unrun-verify | src/routes/History.tsx |  | Log to History rendered flow (save an episode, see it as the newest row with formatted range + day count) needs manual UAT — no React component-test harness; batched to end-of-phase human_verify_mode | open |  | 2026-09-02T10:28:53.933Z |  |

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
    "status": "open",
    "reason": "",
    "recorded_at": "2026-09-02T10:28:53.933Z",
    "resolved_at": null
  }
]
````
