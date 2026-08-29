---
phase: 01-shared-household-account
verified: 2026-08-29T00:00:00Z
status: human_needed
score: 18/21 must-haves verified
behavior_unverified: 3
overrides_applied: 0
behavior_unverified_items:
  - truth: "Signing in on a second device leaves the first device's session valid (SC1, D-09)"
    test: "Sign in on phone A. Sign in on phone B with the same shared credential. Return to phone A and use the app / reload."
    expected: "Phone A stays authenticated — no forced re-login, no displacement. Then sign out on phone A and confirm phone B is still authenticated."
    why_human: "Two independent auth tokens on two clients is a session-isolation invariant; no automated test exercises two concurrent sessions and there is no deployed multi-device environment yet. Structurally guaranteed by PocketBase's stateless token model (logout() is a local authStore.clear() with no server call), but not observed."
  - truth: "Closing and reopening the app lands on the authenticated screen without re-entering the password (ACCT-02)"
    test: "In a browser, sign in, fully close the tab/app, reopen the app URL."
    expected: "The account/household data renders directly with no password prompt; the auth gate never flashes a protected screen before resolving."
    why_human: "Depends on the browser persisting the LocalAuthStore token across a real restart and the 90-day authToken.duration actually being in effect — runtime/temporal behaviour grep cannot see. The 01-01 plan marks this a human check even for the local-first pass."
  - truth: "A child added / renamed / archived on one phone appears on the other after a focus refetch (ACCT-03, SC3)"
    test: "On two signed-in devices: add a child on A, foreground B; rename on B, return to A; archive on A, expand Archived on B; restore."
    expected: "Every change crosses to the other device without a manual reload or app restart."
    why_human: "The sync mechanism (refetchOnWindowFocus + refetchOnMount + query invalidation) is wired and correct in code, but cross-device propagation cannot be observed without the deployed backend and two clients. Explicitly deferred to the follow-up infra plan (01-03 Task 3 human-check)."
human_verification:
  - test: "Provision the Hetzner VPS: DNS record, non-interactive SSH, reconcile deploy/careshift-pocketbase.container against the actual Foundry/Traefik convention, deploy PocketBase behind Traefik with a Let's Encrypt cert."
    expected: "PocketBase answers 200 on /api/health over public HTTPS on the chosen subdomain; the Admin UI /_/ route is IP- or auth-restricted at Traefik."
    why_human: "Requires VPS shell access and DNS control. deploy/README.md is explicitly an unverified template. Deferred and tracked in STATE.md blockers and deploy/README.md 'Deferred to follow-up plan'."
  - test: "After deploy, run `podman stop && podman rm` on the PocketBase container and recreate it from the unit file, then sign in with the shared credential."
    expected: "The seeded shared account, the applied-migrations ledger, and all data survive the recreate (pb_data is a persisted volume)."
    why_human: "Only a local `pocketbase serve` process-restart substitute was run in this pass; the real named-volume-survives-container-recreate check needs the container."
  - test: "Execute 01-01 Task 2 in full: create the Cloudflare Pages project (build `npm run build`, output `dist`), add `public/_redirects` (SPA fallback to /index.html, 200) and `.nvmrc` (Node 22/24), widen PocketBase `--origins` to the Pages production + `*.pages.dev` preview origins, then load the deployed URL and a deep link such as `/children` on a real phone."
    expected: "The deployed URL signs in from a phone browser on mobile data; `/children` returns index.html not a 404; a cross-origin request from the Pages origin gets an `access-control-allow-origin` header for that origin and an unrelated Origin does not."
    why_human: "`public/_redirects` and `.nvmrc` do not exist yet — they are part of the deliberately deferred Task 2. No Cloudflare Pages project exists. Deferred to the follow-up infra plan."
  - test: "On a 375px viewport / iOS simulator, review the login screen, app shell, Children screen (empty, populated, add/edit form, archived section, archive confirm dialog) and the splash."
    expected: "Type renders at the four defined sizes only; tap targets >= 44px; tapping a text field does not zoom iOS Safari; the splash appears only briefly or not at all and no protected screen flashes; the sign-out and archive dialogs trap focus, close on Escape, and restore focus to the opener; a max-length (100 char) child name truncates with an ellipsis in a list row, shows in full in the edit field, and wraps in the dialog title."
    why_human: "Visual/temporal/interaction judgements no assertion covers; batched for end-of-phase per human_verify_mode: end-of-phase (01-02 D1/D2/D3, 01-03 D6)."
  - test: "Read docs/pocketbase-runbook.md as if locked out of the app after six months, then perform the manual password reset via the PocketBase Admin UI and sign in on both phones with the new password (SC4)."
    expected: "The two credentials (superuser vs shared users record) are unambiguous within the first paragraph; the numbered steps produce a working password keyed to the account email; the new credential works on both devices."
    why_human: "Runbook clarity-under-stress and the both-phones-accept-new-password check are judgement + multi-device, not assertable. The manual path itself is documented and the app correctly ships no self-service reset."
---

# Phase 1: Shared Household Account Verification Report

**Phase Goal:** Both parents can sign in on their own phone to one shared, EU-hosted household account and manage the list of children they track.
**Verified:** 2026-08-29
**Status:** human_needed
**Re-verification:** No — initial verification

> **Mode note.** The phase is `Mode: mvp` but the ROADMAP Goal line is not an "As a / I want to / so that" user story (the 01-01 plan flagged this and the planner did not invent one). Verification was done goal-backward against the four ROADMAP Success Criteria rather than a User Flow Coverage table.

> **Local-first context.** This phase ran local-first by explicit, repeated user decision (PROJECT.md Key Decisions; all three SUMMARY files; STATE.md). The ROADMAP goal's two-real-phones proof and the VPS + Cloudflare Pages deployment were deliberately deferred to a follow-up infra plan. Those are recorded below as `human_needed` / deferred items, not as gaps. What was verified hard: every requirement's code against the local stack.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Shared-account sign-in path exists and works (ACCT-01) | ✓ VERIFIED | `src/api/auth.ts` `login()` → `pb.collection('users').authWithPassword`; local PocketBase healthy (`/api/health` → 200); three collections resolve on the live instance |
| 2 | Invalid/absent token → login screen; no flash of protected content | ✓ VERIFIED | `getSession()` checks `authStore.isValid && authStore.record`; `src/App.tsx` `RequireSession` renders `<SplashScreen/>` while `isPending`, `<Navigate to="/login">` on null, `<Outlet/>` only on a session |
| 3 | Sign-out reachable from every authenticated screen and ends this device's session (ACCT-05, SC2) | ✓ VERIFIED | `BottomNav` on every `RequireSession` route; `Settings.tsx` sign-out button → `Dialog` → `logout()` + `setQueryData(sessionQueryKey, null)` + redirect; `logout()` = `pb.authStore.clear()` only, no network call; dialog body: "The other parent's phone stays signed in." |
| 4 | No signup/registration path anywhere; forgotten-password reveals the manual instruction; manual reset documented (ACCT-04, D-07, D-08, SC4) | ✓ VERIFIED | `grep signup\|Sign up\|Create account\|register src` = 0; `Login.tsx` "Forgot password?" toggles a static instruction pointing at the runbook, navigates to no route; `docs/pocketbase-runbook.md` documents superuser-edits-users-record keyed to email + the two-credential distinction |
| 5 | PocketBase SDK imported in exactly one file; lint enforces (D-04) | ✓ VERIFIED | `grep "from 'pocketbase'" src` → only `src/api/client.ts`; `eslint.config.js` `no-restricted-imports` on `src/**` with `src/api/client.ts` ignored; `npm run lint` clean |
| 6 | No bare quota-limit literal (15/35) in src/; guard enforces (D-14) | ✓ VERIFIED | `noLimitLiterals.test.ts` present + passing; manual scan of non-test src finds 15/35 only in prose comments; `newRecordId` length written `3 * 5`; the numbers live only in `pb_migrations/1756400500_seed_year_config_2026.js` |
| 7 | Date-as-string primitives correct across leap years, invalid dates, two timezones (D-11) | ✓ VERIFIED | `src/schemas/date.ts` `isValidYmd` UTC round-trip; `ymd` zod schema; `src/api/dates.ts` `todayYmd` from local parts; `npm test` 71/71 and `npm run test:tz` 71/71 identical |
| 8 | No third-party font / icon / analytics / tracker in the bundle (D-20) | ✓ VERIFIED | `noThirdPartyAssets.test.ts` present + passing; `dist/index.html` references only same-origin `/assets/*` + `/favicon.svg`; icons are hand-authored inline SVG in `src/components/icons/index.tsx` |
| 9 | Three collections (children, parents, year_configs) with all five API rules set explicitly; delete withheld (T-01-13) | ✓ VERIFIED | Each `create_*.js` migration sets `listRule/viewRule/createRule/updateRule = '@request.auth.id != ""'` and `deleteRule: null`; `migrationRules.test.ts` enforces; live: endpoints resolve, unauthenticated create → 400 |
| 10 | Seeds: two parents with stable IDs, one 2026 year_config = 15/35, year unique (D-14, D-15) | ✓ VERIFIED | `seed_parents.js` → `parent000000001` / `parent000000002`; `seed_year_config_2026.js` → year 2026, per_child_limit 15, per_parent_cap 35; `year_configs` has a unique index on `year`. (Migration code verified; live row contents documented in SUMMARY, not re-checked — pb_data is gitignored and needs auth.) |
| 11 | Idempotent create: a retried create with the same client id returns the existing record (CHILD-04, D-12) | ✓ VERIFIED | `createChild` generates id up front, catches `isDuplicateId` → `getOne(id)`; `children.test.ts`: "one create, then one read" and "two retried creates resolve to the same record" |
| 12 | An auto-cancelled overlapping list call surfaces no user-facing error (CHILD-04, Pitfall A) | ✓ VERIFIED | `listChildren` catches `isAborted(err)` → returns `[]`; `children.test.ts` "swallows an abort-flagged rejection" |
| 13 | Removal is a soft archive; no hard delete in code; server refuses hard delete (CHILD-04, D-16) | ✓ VERIFIED | `archiveChild`/`restoreChild` write `archived_at`; `children.ts` contains no `.delete(` call; `children` collection `deleteRule: null`; SUMMARY records live unauth delete → 403 |
| 14 | The Children screen renders every UI-SPEC state (CHILD-05, SC3) | ✓ VERIFIED | `Children.tsx`: `SkeletonRow` on `isPending`, `ErrorCard` + retry on `isError`, verbatim empty state, two-line rows with Edit + `aria-label={`Archive ${name}`}`, no count label, `ChildForm` with both validation strings + Clear, `ArchivedSection` collapsible hidden-until-archived, destructive archive `Dialog` with verbatim copy, inline save-failure |
| 15 | Rename / optional-inert birthdate / clear birthdate; no age or eligibility logic (CHILD-02, CHILD-03, D-18, D-19) | ✓ VERIFIED | `updateChild` patches `name`/`birth_date`; `childPatch` rejects empty name (min 1); `birthDate: null` clears; `map.ts` normalises absent date → null; SUMMARY grep confirms no age/eligibility/ages-out anywhere in src/ |
| 16 | Cross-device sync mechanism is wired (ACCT-03) | ✓ VERIFIED | `useChildren` sets `refetchOnWindowFocus: true`, `refetchOnMount: true`, `staleTime: 0`; all four mutations `invalidateQueries(['children'])` on success |
| 17 | `src/platform/env.ts` throws a named error at import time when VITE_PB_URL is absent (D-06) | ✓ VERIFIED | `MissingEnvVarError` thrown from module-eval `readAbsoluteHttpsUrl`; also rejects non-absolute / non-https (loopback http allowed for local dev) |
| 18 | Bottom nav is data-driven, three fixed items, cannot overflow (D-6) | ✓ VERIFIED | `navItems.ts` has exactly 3 entries (Overview, Children, Settings); `BottomNav.tsx` maps over `navItems`, no hard-coded path; `/children` registered under `RequireSession` in `App.tsx` |
| 19 | Signing in on one device does not sign the other out (SC1, D-09) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Code correct: stateless tokens, `logout()` local-only, no account-wide invalidation in src/. No test / no deployed environment exercises two concurrent sessions — see Human Verification |
| 20 | Session persists across a real app restart without re-login (ACCT-02) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Code + wiring present: LocalAuthStore persistence, 90-day `authToken.duration` migration, `isValid` gate. Browser-restart persistence not exercised by any test — see Human Verification |
| 21 | A child change on one phone propagates to the other (ACCT-03, SC3) | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Sync mechanism wired (truth 16). Two-device propagation deferred with the infra plan — see Human Verification |

**Score:** 18/21 truths verified (3 present, behavior-unverified)

### Deferred Items

Not addressed by a later ROADMAP phase, but deliberately and explicitly deferred by the user to a follow-up infrastructure plan (tracked in `.planning/STATE.md` Blockers and `deploy/README.md` "Deferred to follow-up plan"). Not counted as gaps per the phase's local-first mandate.

| # | Item | Owner | Notes |
|---|------|-------|-------|
| 1 | VPS deploy: DNS, SSH, Traefik route, Let's Encrypt cert, Admin UI hardening | follow-up infra plan | `deploy/*` are an unverified template |
| 2 | `pb_data` survives `podman rm` + recreate | follow-up infra plan | only a local process-restart substitute was run |
| 3 | Cloudflare Pages publish + `public/_redirects` + `.nvmrc` + widened `--origins` + phone cross-origin sign-in | follow-up infra plan | 01-01 Task 2, skipped in full |
| 4 | Deep link `/children` → index.html via `public/_redirects` | follow-up infra plan | file not created (part of Task 2) |
| 5 | Two-phone cross-device proof for ACCT-01 / ACCT-02 / ACCT-03 | follow-up infra plan | 01-03 Task 3 human-check |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/api/client.ts` | Single SDK instance | ✓ VERIFIED | Only `pocketbase` import site; built from `env.VITE_PB_URL` |
| `src/api/auth.ts` | login / getSession / logout | ✓ VERIFIED | logout is local-only clear |
| `src/platform/env.ts` | Fail-fast VITE_PB_URL | ✓ VERIFIED | Named error at import |
| `src/schemas/date.ts` + `src/api/dates.ts` | ymd / isValidYmd / todayYmd | ✓ VERIFIED | TZ-tested |
| `pb_migrations/1756400000_users_token_duration.js` | 90-day authToken.duration | ✓ VERIFIED | `60*60*24*90` on `users` |
| `pb_migrations/175640010{0,200,300}_create_*.js` | 3 collections, explicit rules | ✓ VERIFIED | all five rule keys set; guarded |
| `pb_migrations/17564004{00,500}_seed_*.js` | 2 parents + 2026 config | ✓ VERIFIED | stable IDs; 15/35 |
| `src/api/ids.ts` / `errors.ts` / `map.ts` / `children.ts` / `config.ts` / `types.ts` | children api surface | ✓ VERIFIED | idempotent create, abort-swallow, app-owned DTOs, no delete call |
| `src/schemas/child.ts` | childInput / childPatch, bound = migration | ✓ VERIFIED | `CHILD_NAME_MAX = 100`; test asserts equality with migration column |
| `src/hooks/useChildren.ts` / `useSession.ts` | query wrappers | ✓ VERIFIED | refetch on focus/mount; invalidation |
| `src/routes/Login.tsx` / `Settings.tsx` / `Overview.tsx` / `Children.tsx` | screens | ✓ VERIFIED | UI-SPEC copy; no signup; sign-out dialog |
| `src/components/*` (Button, Input, Dialog, ListRow, ErrorCard, SkeletonRow, SplashScreen, BottomNav, ChildForm, ArchivedSection, icons) | hand-built primitives | ✓ VERIFIED | substantive (Dialog 130 lines, ChildForm 138); tokens consumed; inline SVG icons |
| `src/styles/tokens.css` + `global.css` | design token contract | ✓ VERIFIED (visual = human) | present; 16px form-control font; guard passes |
| `src/guards/{noLimitLiterals,noThirdPartyAssets,migrationRules}.test.ts` | source-scan guards | ✓ VERIFIED | all present + passing; fire-on-violation claimed in SUMMARY |
| `docs/pocketbase-runbook.md` | ACCT-04 manual reset path | ✓ VERIFIED | two-credential distinction, numbered reset, lost-phone, backup; linked from deploy/README.md |
| `deploy/Dockerfile` + `careshift-pocketbase.container` + `README.md` | VPS deploy artifacts | ⚠️ TEMPLATE | present, explicitly labelled unverified pending VPS access |
| `public/_redirects` | Cloudflare Pages SPA fallback | ✗ NOT CREATED | part of deferred Task 2 (see Deferred Items) |
| `.nvmrc` | Node major pin | ✗ NOT CREATED | part of deferred Task 2 |
| `.env.example` / `.env.local` | env templates | ✗ NOT CREATED | this environment refuses `.env*` writes; documented as a manual step in deploy/README.md |

### Key Link Verification

| From | To | Via | Status |
|------|----|----|--------|
| `src/api/client.ts` | `src/platform/env.ts` | `new PocketBase(env.VITE_PB_URL)` | ✓ WIRED |
| `src/App.tsx` | `src/hooks/useSession.ts` | `RequireSession` reads `useSession()`, splash while pending | ✓ WIRED |
| `src/routes/Settings.tsx` | `src/api/auth.ts` | confirmed sign-out calls `logout()`, clears session query | ✓ WIRED |
| `src/routes/Login.tsx` | `src/api/auth.ts` | form submit calls `login()`, fixed message on rejection | ✓ WIRED |
| `src/components/BottomNav.tsx` | `src/routes/navItems.ts` | `navItems.map(...)`, no hard-coded path | ✓ WIRED |
| `src/routes/Children.tsx` | `src/hooks/useChildren.ts` | reads list + mutations via the hook, never imports `src/api/` | ✓ WIRED |
| `src/hooks/useChildren.ts` | `src/api/children.ts` | query + mutation fns, invalidate `['children']` | ✓ WIRED |
| `src/api/children.ts` | `src/api/ids.ts` | `createChild` generates id before the call | ✓ WIRED |
| `src/api/children.ts` | `src/api/client.ts` | `import { pb } from './client'` | ✓ WIRED |
| `src/routes/navItems.ts` | `src/routes/Children.tsx` | Children entry + `/children` route under RequireSession | ✓ WIRED |
| `public/_redirects` | `dist/_redirects` | Vite copies `public/` | ✗ NOT WIRED — file absent (deferred Task 2) |
| `deploy/careshift-pocketbase.container` | `pb_migrations/` | unit mounts/bakes pb_migrations | ⚠️ TEMPLATE — not run via Podman |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `Children.tsx` list | `useChildren().data` | `listChildren()` → `pb.collection('children').getList` → live PocketBase | Yes (query, mapped to `Child`) | ✓ FLOWING |
| `Overview.tsx` / `Settings.tsx` | static placeholder copy | n/a — Phase 1 placeholders by D-14 | n/a | ✓ EXPECTED (Phase 3 owns quota) |
| auth gate | `useSession().data` | `getSession()` → `pb.authStore` | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Lint clean | `npm run lint` | no output, exit 0 | ✓ PASS |
| Unit suite | `npm test` | 10 files, 71 passed | ✓ PASS |
| TZ suite | `npm run test:tz` | 71 passed identical | ✓ PASS |
| Production build | `npm run build` | `tsc -b && vite build` OK, dist emitted | ✓ PASS |
| PocketBase health | `curl /api/health` | 200 | ✓ PASS |
| Collections exist + rule-filtered | `curl /api/collections/{children,parents,year_configs}/records` | 200, empty items (unauth filtered) | ✓ PASS |
| Unauth create rejected | `curl -X POST /api/collections/children/records` | 400 | ✓ PASS |
| SDK single-import | `grep "from 'pocketbase'" src` | only `client.ts` | ✓ PASS |
| No 15/35 literal in src | `grep -E` non-test src | only prose comments | ✓ PASS |
| No password in git history | `git grep` password patterns across `--all` | none | ✓ PASS |
| Two-phone session isolation | — | needs deployed multi-device env | ? SKIP → human |
| Browser-restart session persistence | — | needs a real browser restart | ? SKIP → human |

### Probe Execution

No `scripts/*/tests/probe-*.sh` in the repo and the phase declares none. The plan's `<automated>` verify blocks are the `npm` gates above, all green.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| ACCT-01 | 01-01 | Two parents sign in to one shared account (email+password) | ✓ SATISFIED (code) / ? multi-device human | `login()` + users collection; two-phone proof deferred |
| ACCT-02 | 01-01 | Session persists across app restarts | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | 90-day token migration + LocalAuthStore; restart not exercised |
| ACCT-03 | 01-03 | Both devices see the same data; change syncs | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | refetch-on-focus/mount + invalidation wired; two-phone proof deferred |
| ACCT-04 | 01-02 | One recovery email resets a lost password | ✓ SATISFIED | `docs/pocketbase-runbook.md` manual path keyed to account email (D-08); no in-app recovery by design |
| ACCT-05 | 01-02 | Sign out from any screen | ✓ SATISFIED | BottomNav everywhere → Settings → `logout()` |
| CHILD-01 | 01-03 | Add a child with a name | ✓ SATISFIED | `createChild` + `childInput` (trim, min 1, max 100, non-ASCII ok) |
| CHILD-02 | 01-03 | Optionally record a birthdate | ✓ SATISFIED | nullable `birth_date`; normalises absent → null; inert |
| CHILD-03 | 01-03 | Edit name and birthdate | ✓ SATISFIED | `updateChild` + `childPatch`; clear birthdate = null; empty name rejected |
| CHILD-04 | 01-03 | Remove a child, history preserved | ✓ SATISFIED | soft archive; `deleteRule: null`; no delete call in code |
| CHILD-05 | 01-03 | See the list of children | ✓ SATISFIED | `Children.tsx` all states; server-side name,id sort |

All 10 declared requirement IDs are accounted for. REQUIREMENTS.md maps exactly ACCT-01..05 and CHILD-01..05 to Phase 1 — no orphaned IDs.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `deploy/README.md`, `deploy/careshift-pocketbase.container` | — | "unverified template" / `(DEFERRED — needs VPS)` markers | ℹ️ Info | Deliberate and documented; not debt markers — they reference the tracked follow-up plan |
| `src/routes/children.ts` etc. | — | `return []` in `listChildren` catch | ℹ️ Info | Intentional abort-swallow (Pitfall A), tested; not a stub — real data flows on the winning call |
| `Overview.tsx` / `Settings.tsx` | — | static placeholder copy | ℹ️ Info | Complete-as-specified for Phase 1 (D-14 scopes quota UI to Phase 3), not stubs |

No `TODO`/`FIXME`/`XXX`/`HACK` debt markers in phase-modified source files. `.planning/WINDOWS.md` Overview→/children note was resolved in 01-03.

### Human Verification Required

See the `human_verification` and `behavior_unverified_items` frontmatter. Summary:

1. **Two-phone session isolation** — sign in on A and B, confirm neither displaces the other; sign out on A, confirm B stays in.
2. **Browser-restart session persistence** — sign in, close, reopen, land authenticated with no prompt.
3. **Cross-device child sync** — add/rename/archive/restore on one device shows on the other after focus.
4. **VPS deploy + `pb_data` container-recreate survival** — provision the VPS, deploy, recreate the container, confirm data + migrations survive.
5. **Cloudflare Pages publish** — create the Pages project, add `public/_redirects` + `.nvmrc`, widen `--origins`, confirm phone sign-in and `/children` deep link.
6. **Visual/interaction pass** — type scale, 44px tap targets, iOS no-zoom, splash timing / no protected-screen flash, dialog focus-trap + Escape + restore, 100-char name truncation vs wrap.
7. **Manual password-reset walkthrough** — follow the runbook, reset via Admin UI, sign in on both phones with the new credential.

### Gaps Summary

No blocking gaps. Every requirement's implementation exists and is correct against the local PocketBase stack: the `src/api/` SDK seam and its lint enforcement, the fail-fast env module, the splash-gated auth gate, local-only sign-out semantics, the three collections with explicit rules and their seeds, the client-supplied-id idempotent create, the abort-swallowing list, the soft archive with a withheld delete rule, the full set of Children screen states, date-as-string handling that is green under two timezones, and the quota literals confined to `pb_migrations/`. `npm run lint`, `npm test` (71), `npm run test:tz` (71) and `npm run build` all pass; the local PocketBase instance serves the three collections and rejects unauthenticated writes.

What remains is exactly the work the user deliberately deferred: a real public HTTPS deployment (Hetzner VPS + Traefik + Cloudflare Pages), the `public/_redirects` / `.nvmrc` files that only matter once Pages exists, and every proof that requires two physical phones or a browser restart. These are tracked in `.planning/STATE.md` blockers and `deploy/README.md` and must be closed by the follow-up infra plan before Phase 1 can be called done end-to-end. Status is `human_needed` because those checks — plus the batched visual pass — are non-empty, not because anything in the codebase is missing or wrong.

---

_Verified: 2026-08-29_
_Verifier: Claude (gsd-verifier)_
