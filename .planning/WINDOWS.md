---
schema_version: 1
open_count: 0
waived_count: 0
fixed_count: 1
total_count: 1
last_updated: 2026-08-29T12:14:57.827Z
---

# Broken Windows Ledger

> Cross-phase defect register. With `workflow.windows_enforce` enabled, `/gsd-ship` blocks while `open_count > 0`.
> Waive with `gsd-tools windows waive <id> "<reason>"` (reason required).
> Mark fixed with `gsd-tools windows fixed <id>`.

| id | phase | kind | file | line | description | status | reason | recorded_at | resolved_at |
|----|-------|------|------|------|-------------|--------|--------|-------------|-------------|
| 1 | 01 | todo | src/routes/Overview.tsx |  | Go to Children link targets /children, a route plan 01-03 adds — no-match state until then | fixed |  | 2026-08-29T11:51:42.778Z | 2026-08-29T12:14:57.827Z |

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
  }
]
````
