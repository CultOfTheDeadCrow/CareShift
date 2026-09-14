---
status: resolved
trigger: "Login form on the production CareShift deploy (https://careshift.infinite-sidequests.dev/login) requires two submit attempts to actually log in."
created: 2026-09-13
updated: 2026-09-14
---

# Debug Session: login-requires-two-submits

## Symptoms

- **Expected behavior:** Submitting valid household credentials on `/login` logs in and navigates to `/`.
- **Actual behavior:** First submit visibly clears the password field, shows no error banner, and does not navigate — the user stays on `/login`. Retyping the password and submitting again succeeds and navigates to `/`.
- **Error messages:** None observed. No `ErrorCard` banner renders on the failing first attempt (the app's `catch` block in `src/routes/Login.tsx`'s `handleSubmit` always sets an `errorKind` and renders a banner on any caught failure — so either that path isn't being hit, or something is happening outside that try/catch, e.g. a remount).
- **Timeline:** First noticed today (2026-09-13), the very first time anyone logged into this app on its first-ever production deploy (fresh service worker registration at this origin, `registerType: 'autoUpdate'`). Not yet confirmed whether it reproduces against local dev (no production PocketBase/Traefik in front of it there) — worth checking during investigation.
- **Reproduction:** 100% reproducible — every login attempt (fresh session, e.g. after logging out or opening `/login` cold) requires exactly two submits: first fails silently (password field clears, no error, no navigation), second succeeds.

## Context / Prior Investigation Notes

Relevant files identified before investigation started:
- `src/routes/Login.tsx` — `handleSubmit`: on success, calls `login(email, password)`, invalidates the session query, and navigates to `/`; on any caught error, sets `errorKind` (always renders one of three `ErrorCard` messages) and clears the password field. No code path clears the password field without also setting `errorKind`.
- `src/api/auth.ts` — the actual `login()` call (not yet inspected in this session).
- `src/hooks/useSession.ts` — `sessionQueryKey` / session query (not yet inspected in this session).
- `src/platform/pwa.ts` — service worker registration (`useRegisterSW` from `virtual:pwa-register/react`), `registerType: 'autoUpdate'`. Does NOT explicitly reload on `controllerchange` in this file — but this is the very first page load at this origin ever, so SW install/activation timing during the first form interaction is a live hypothesis worth checking.
- `vite.config.ts` — VitePWA workbox config: `navigateFallback: '/index.html'` plus a custom `runtimeCaching` `NetworkFirst` rule matching `request.mode === 'navigate'` (3s timeout). This only affects navigation requests, not POST/fetch calls from the login form, but is worth ruling out if there's any unexpected page-level reload/re-navigation happening.

Hypotheses to consider (not yet tested):
1. Service-worker install/activation race on first-ever visit somehow interrupts or duplicates the first submit.
2. `login()` in `src/api/auth.ts` throws in a way that bypasses/escapes the try/catch in `Login.tsx` (e.g. an error thrown from a microtask outside the awaited call, or a duplicate/stale closure issue).
3. PocketBase's auth rate limiter (migration `1756400800`, `*:auth` 2 req/3s) or some other server-side transient rejection on the very first request after a cold path (e.g. CORS preflight, first TLS/keep-alive connection) that isn't being classified/surfaced correctly by `classifyError`.
4. A double-invocation of `handleSubmit` (React StrictMode double-render in dev is not applicable to prod, but worth checking for an event-listener duplication bug) where the first invocation's state updates get clobbered by a second one before the error banner renders.

## Current Focus

bug_class: Bohrbug (100% deterministic, same repro every time — routes to deterministic reproduction; SBFL skipped, no failing test exists yet)
knowledge_base: no match (knowledge-base.md does not exist yet — first session)

hypothesis: >
  On submit, `Login.handleSubmit` calls
  `queryClient.invalidateQueries({ queryKey: sessionQueryKey })`. TanStack Query v5's
  `invalidateQueries` defaults to `refetchType: 'active'` — it refetches ONLY queries
  that currently have observers. While the user is on `/login`, `RequireSession`
  (the app's ONLY `useSession()` consumer, src/App.tsx:31) is unmounted, so the
  session query is INACTIVE. It is therefore marked invalidated but NOT refetched,
  and the awaited promise resolves immediately with the cache still holding the
  stale `null` written earlier by the `/` → `/login` bounce (or by Settings sign-out,
  src/routes/Settings.tsx:420). `navigate('/')` then mounts `RequireSession`, which
  reads `data === null` with `isPending === false` on its FIRST render and returns
  `<Navigate to="/login" replace />` — bouncing straight back and REMOUNTING `Login`,
  which resets `password`/`email`/`errorKind` to their initial values. That remount
  is why the password clears with NO error banner (nothing threw; the catch block
  never ran). The mount-triggered refetch still lands in the cache a tick later, so
  the SECOND submit finds a non-null cached session and the gate lets it through.
test: >
  TDD red — write src/routes/Login.flows.test.tsx that renders the REAL
  `RequireSession` gate + real `Login`, starts at `/` with no session (the PWA
  start_url path that caches `null`), then submits valid credentials ONCE.
expecting: >
  RED: after one successful submit the test is still on `/login` with an empty
  password field and no error banner. If instead it lands on `/` first try, the
  hypothesis is refuted and the SW/rate-limit hypotheses move up.
next_action: >
  DONE — session closed out. Human confirmed the fix on the live production
  deploy (cold open + sign-out/sign-in, both single-submit). Fix committed as
  96896ed, session archived to .planning/debug/resolved/, knowledge base seeded.

tdd_checkpoint:
  test_file: "src/routes/Login.flows.test.tsx"
  test_name: "sign-in hands off to the auth gate on the FIRST submit (3 cases)"
  status: "green"
  green_output: "Tests 6 passed (6) — all 3 red cases now pass, the 3 already-passing cases stayed green"
  failure_output: |
    × signs in on one submit after the cold /-> /login bounce
    × signs in on one submit after a sign-out cached a null session
    × leaves the session cache holding the live session, not a stale null
    (Unable to find an element with the text: Overview screen — DOM shows the
    Login form re-rendered with an empty password field and no ErrorCard.)

reasoning_checkpoint:
  hypothesis: >
    `await invalidateQueries({ queryKey: sessionQueryKey })` in Login.tsx:67 is a
    silent no-op while on /login, because TanStack v5 defaults its refetch to
    `type: 'active'` and the session query has zero observers there. The cache
    still holds a stale `null` when `navigate('/')` runs, so RequireSession
    bounces back to /login and remounts Login, resetting its useState fields.
  confirming_evidence:
    - "Source: query-core queryClient.js:143 — `type: refetchType ?? type ?? 'active'`."
    - "grep: useSession() has exactly ONE consumer, RequireSession (App.tsx:31), and /login is its route SIBLING — so the query is provably inactive on /login."
    - "RED run: the 3 cached-null cases FAIL and the 1 no-cache case PASSES — an exact differential on the predicted precondition."
    - "RED failure DOM shows empty password + no ErrorCard, reproducing the prod symptom in-process with no service worker and no network."
    - "Code: the only setPassword('') sits in the catch beside an always-non-null setErrorKind — so a cleared field with no banner cannot come from the error path."
  falsification_test: >
    Changing ONLY the refetchType (touching neither the gate nor login()) must
    turn all 3 red cases green while the 3 passing cases stay green. If the red
    cases persist, the inactive-query mechanism is not the cause.
  fix_rationale: >
    Addresses the causal defect, not the symptom: the code's stated intent is to
    refresh the session cache before handing off to the gate, and it silently
    fails to. `refetchType: 'all'` makes the awaited re-probe actually execute
    getSession() and write the cache before navigate() fires. It does NOT paper
    over the symptom (e.g. by retrying, delaying navigation, or weakening the gate).
  blind_spots:
    - "Condition (B) — the gate redirecting on stale-null while a refetch is in flight — remains latent. Post-fix no caller reaches / with a stale null, but a future second useSession consumer could resurrect it."
    - "Verified in jsdom against a mocked src/api/auth seam; the real PocketBase authStore write is assumed synchronous before login() resolves (it is — authWithPassword sets the store before returning)."
    - "Production path not yet re-tested against the live deploy; that is the human-verify checkpoint."
  candidate_causes:
    - "code: invalidateQueries refetchType default excludes the observer-less session query (CONFIRMED)"
    - "code/architecture: RequireSession treats stale-null-with-refetch-in-flight as signed-out (CONFIRMED, contributing)"
    - "environment: service worker / Traefik / TLS cold-path interfering with the first POST (ELIMINATED — reproduces in jsdom offline)"
    - "config: PocketBase *:auth rate limiter (2 req/3s) rejecting the first attempt (ELIMINATED — any rejection renders a banner; none appears)"
  and_gate: >
    YES — two conditions must hold simultaneously. (A) the pre-navigation
    re-probe never runs, AND (B) the gate decides from cached data alone without
    waiting on the in-flight probe. Fixing either breaks the chain; (A) is the
    causal defect (the code fails at what it explicitly intends) so it gets the
    minimal fix, and (B) is documented above as a latent fragility rather than
    speculatively rewritten.

## Evidence

- timestamp: 2026-09-13
  checked: `.planning/debug/knowledge-base.md`
  found: File does not exist — no prior resolved sessions to match against.
  implication: No known-pattern shortcut; full investigation required.

- timestamp: 2026-09-13
  checked: `grep -rn "useSession|sessionQueryKey" src`
  found: >
    `useSession()` has exactly ONE consumer in the whole app — `RequireSession`
    in src/App.tsx:31. Every other reference is `sessionQueryKey` used for direct
    cache writes (queryClient.ts:17 `setQueryData(null)` on 401,
    Settings.tsx:420 `setQueryData(null)` on sign-out) or the Login invalidate.
  implication: >
    The session query has ZERO observers whenever the user is on `/login`,
    because `/login` is a sibling route of the `RequireSession` layout route
    (src/App.tsx router config), not a child of it. Any `invalidateQueries` call
    made from `Login` therefore targets an INACTIVE query.

- timestamp: 2026-09-13
  checked: src/routes/Login.tsx handleSubmit (lines 60-75)
  found: >
    The ONLY code path that clears the password (`setPassword('')`, line 71) is
    inside the `catch`, which unconditionally also calls
    `setErrorKind(classifyError(err))` (line 70) — and `classifyError` always
    returns one of the three kinds, never null, so a banner ALWAYS renders when
    the catch runs.
  implication: >
    "Password cleared + NO banner" is logically impossible via the catch path.
    The password must be clearing through a component REMOUNT (fresh `useState('')`),
    not through the error handler. This eliminates every "login threw an error"
    hypothesis and points at unexpected re-navigation back to `/login`.

- timestamp: 2026-09-13
  checked: src/App.tsx `RequireSession` (lines 30-35)
  found: >
    `const { data: session, isPending } = useSession();`
    `if (isPending) return <SplashScreen />;`
    `if (!session) return <Navigate to="/login" replace />;`
    The gate renders `Navigate` on its very first render whenever cached data is
    `null` — `isPending` is false as soon as ANY data (including `null`) is cached,
    so the splash does NOT cover a stale-null re-probe. The `useSession` docstring
    explicitly banks on this ("the query never falls back to pending once cached").
  implication: >
    A cached `null` at navigate() time produces an immediate, silent bounce back to
    `/login` and remounts `Login` — matching the symptom exactly (cleared fields,
    no banner, no navigation).

- timestamp: 2026-09-13
  checked: Sources of a cached `null` session
  found: >
    Two, both on the reported repro paths:
      1. Cold open at `/` (the manifest `start_url` in vite.config.ts) — the gate
         mounts, `getSession()` returns null, the null is cached, then it redirects
         to `/login` and the query goes inactive.
      2. Sign-out — src/routes/Settings.tsx:417-421 does
         `queryClient.setQueryData(sessionQueryKey, null)` then
         `navigate('/login', { replace: true })`.
    Note the persister is NOT involved: src/lib/queryPersister.ts:64
    `shouldDehydrateQuery: (query) => query.queryKey[0] !== 'session'` explicitly
    excludes the session key from IndexedDB.
  implication: >
    Both reported repro paths ("after logging out", "opening /login cold" via the
    installed PWA start_url) guarantee the cached-null precondition — which explains
    why this is 100% reproducible rather than intermittent. Typing `/login` directly
    into a fresh tab would NOT reproduce it (no cache entry -> `isPending` -> splash).

- timestamp: 2026-09-13
  checked: src/platform/pwa.ts, vite.config.ts VitePWA block
  found: >
    `useOfflineReady` consumes only `offlineReady` from `useRegisterSW()`, never
    `needRefresh`, and performs no reload. The one `runtimeCaching` rule matches
    `request.mode === 'navigate'` only — a login POST is never a navigate request.
  implication: >
    No service-worker code path reloads or remounts the page on submit. The SW
    hypothesis has no mechanism (see Eliminated).

- timestamp: 2026-09-13
  checked: src/routes/ directory listing
  found: >
    Flow tests exist for Children, History, Log, Overview, Settings and YearSummary
    — but there is NO Login.flows.test.tsx and no test of `RequireSession` anywhere.
  implication: >
    The one screen with zero rendered-flow coverage is the one that shipped the bug.
    This is the "why not caught" answer for the knowledge-base entry.

- timestamp: 2026-09-14
  checked: >
    node_modules/@tanstack/query-core/build/modern/queryClient.js:140-143
    (installed @tanstack/react-query 5.102.8)
  found: >
    `invalidateQueries` computes its refetch filter as
    `type: filters?.refetchType ?? filters?.type ?? "active"`.
    With no `refetchType` passed, the follow-up `refetchQueries` runs with
    `type: "active"` — which matches ONLY queries that currently have observers.
  implication: >
    MECHANISM CONFIRMED AT SOURCE LEVEL. `await queryClient.invalidateQueries({
    queryKey: sessionQueryKey })` in Login.tsx:67 matches zero queries while the
    user is on `/login` (session query has no observers there — see the
    useSession-consumer evidence above). It marks the query stale and resolves
    IMMEDIATELY without ever calling `getSession()`. The `await` is a no-op: the
    cache still holds the stale `null` when `navigate('/')` runs on line 68.

- timestamp: 2026-09-14
  checked: >
    TDD RED — ran the pre-existing src/routes/Login.flows.test.tsx
    (`npx vitest run src/routes/Login.flows.test.tsx`), which drives the REAL
    `RequireSession` gate + real `Login` through one submit.
  found: >
    3 failed / 3 passed, and the split is an exact differential on the
    cached-null precondition:
      FAIL  "signs in on one submit after the cold / -> /login bounce"
      FAIL  "signs in on one submit after a sign-out cached a null session"
      FAIL  "leaves the session cache holding the live session, not a stale null"
      PASS  "signs in on one submit when /login is opened with no cached session"
      PASS  "a rejected sign-in shows the error banner and stays on /login"
      PASS  "does not cache a session when sign-in is rejected"
    The failing DOM dump shows the Login form re-rendered with an EMPTY password
    field and NO ErrorCard — the production symptom, reproduced in-process.
  implication: >
    Every case with a cached `null` fails; the one case with NO cache entry
    (gate sits in `isPending` -> SplashScreen, never redirects) passes. That is
    the precise line the hypothesis predicted, and it simultaneously refutes any
    "login() threw" explanation — the reject-path tests pass and DO show a banner.
    Hypothesis CONFIRMED. Bug is now reproducible in a test, not just in prod.

- timestamp: 2026-09-14
  checked: >
    GREEN attempt 1 — applied `refetchType: 'all'` to Login.tsx and re-ran the suite.
  found: >
    3 failures -> 1. Now passing: the cold `/` -> `/login` bounce case AND the
    "cache holds the live session" case. Still failing: ONLY
    "signs in on one submit after a sign-out cached a null session".
  implication: >
    The primary mechanism is confirmed fixed for every path where the gate has
    previously mounted. The single hold-out needs its own explanation before the
    fix can be accepted — investigated next rather than assumed benign.

- timestamp: 2026-09-14
  checked: >
    query-core query.js:165-168, utils.js:160-166 (`ensureQueryFn`), and
    queryClient.js:152-157 (`refetchQueries`).
  found: >
    A query created by `setQueryData` alone carries NO `queryFn`. On refetch,
    query.js:165-168 tries to borrow one from an observer — but on `/login`
    there are none — so `ensureQueryFn` returns
    `() => Promise.reject(new Error("Missing queryFn: ..."))` (utils.js:165).
    `refetchQueries` then SWALLOWS that rejection at queryClient.js:154
    (`promise = promise.catch(noop)`), so it never reaches Login's catch and no
    banner renders. Confirmed in the DOM dump of the failing test: the login form
    re-renders with no ErrorCard.
  implication: >
    The hold-out is a TEST-FIDELITY defect, not a product defect. The test seeded
    `setQueryData(sessionQueryKey, null)` into a FRESH QueryClient whose gate had
    never mounted, building a queryFn-less query. Production cannot reach that
    state: `/settings` (the only sign-out trigger) lives INSIDE `RequireSession`,
    so the gate has necessarily mounted and registered the queryFn before
    `handleSignOut` nulls the cache; the other null-writer (the 401 handler in
    queryClient.ts) likewise fires only from queries that live under the gate;
    and queryPersister.ts:64 excludes the `session` key from rehydration. The
    test must model sign-out the way it actually occurs.

- timestamp: 2026-09-14
  checked: >
    HUMAN VERIFY — user exercised the live production deploy
    (https://careshift.infinite-sidequests.dev) on both reported repro paths:
    cold open of the installed PWA at the `/` start_url, and an explicit
    sign-out from `/settings` followed by sign-in.
  found: >
    Both paths signed in on a SINGLE submit. No cleared-password-without-banner
    behaviour on either. Verdict: CONFIRMED FIXED.
  implication: >
    The jsdom-level fix carries to production. Closes the one blind spot the
    reasoning_checkpoint flagged ("production path not yet re-tested against the
    live deploy").

- timestamp: 2026-09-14
  checked: >
    CLOSE-OUT — staging the fix. The resume directive listed only Login.tsx and
    Login.flows.test.tsx, but the working tree also held a one-token change in
    src/App.tsx (`function RequireSession` -> `export function RequireSession`).
    Tested whether that change is part of the fix or unrelated drift, by
    reverting App.tsx alone and re-running the gates.
  found: >
    LOAD-BEARING, not drift. Without the export: `npx tsc -b` emits
    `src/routes/Login.flows.test.tsx(54,10): error TS2614: Module '"../App"'
    has no exported member 'RequireSession'`, and the regression suite goes
    6 failed / 6 — it cannot import the real gate at all. Restored, and the
    file has no other delta.
  implication: >
    src/App.tsx belongs in the fix commit; omitting it would have shipped a
    commit that fails typecheck and its own regression test. The
    `files_changed` list below is corrected to include it. The directive's
    intent — do not sweep up UNRELATED working-tree files — is preserved:
    exactly three files were staged by explicit path, and the many other
    modified/untracked files were left alone.

- timestamp: 2026-09-14
  checked: >
    Final pre-commit gates on the restored three-file state.
  found: >
    `npx vitest run` -> 54 files, 533 tests, 0 failures.
    `npx tsc -b` -> clean. `npx eslint` on all three changed files -> exit 0.
    Committed as 96896ed (3 files changed, 214 insertions, 2 deletions).
  implication: Fix is landed on `main` with all gates green.

## Eliminated

- hypothesis: >
    Service-worker install/activation race on the first-ever visit interrupts or
    duplicates the first submit (original hypothesis 1).
  evidence: >
    No mechanism exists: `useOfflineReady` (src/platform/pwa.ts) consumes only
    `offlineReady`, never `needRefresh`, and performs no reload; the single
    `runtimeCaching` rule in vite.config.ts matches `request.mode === 'navigate'`
    only, which a login POST never is. Decisively refuted by the RED test run —
    the bug reproduces in jsdom with no service worker present at all.
  timestamp: 2026-09-14

- hypothesis: >
    `login()` in src/api/auth.ts throws in a way that escapes the try/catch, or
    PocketBase's `*:auth` rate limiter / a CORS-preflight / cold-connection
    transient rejects the first request and is misclassified (original
    hypotheses 2 and 3).
  evidence: >
    Logically impossible given the symptom: the only `setPassword('')` is inside
    the catch (Login.tsx:71), which always also sets a non-null `errorKind`
    (line 70, `classifyError` never returns null), so any thrown error ALWAYS
    renders a banner — and no banner appears. Confirmed by the RED run: the two
    rejection-path tests PASS, proving the catch path works and is visible. In
    the failing tests `login()` resolves successfully and the form still resets.
  timestamp: 2026-09-14

- hypothesis: >
    Double-invocation of `handleSubmit` (duplicated event listener) where the
    first invocation's state updates get clobbered (original hypothesis 4).
  evidence: >
    `handleSubmit` is guarded by `if (submitting) return` (Login.tsx:62) and is
    bound once via the JSX `onSubmit` prop, so no duplicate listener can exist.
    The RED test reproduces the bug with a single userEvent click.
  timestamp: 2026-09-14

## Resolution

root_cause: >
  Two conditions combine (AND-gate — neither alone produces the symptom):

  (A) PRIMARY, in the login flow — src/routes/Login.tsx:67 re-probes the session
      with `await queryClient.invalidateQueries({ queryKey: sessionQueryKey })`.
      TanStack Query v5 defaults that call's refetch filter to `type: 'active'`
      (query-core queryClient.js:143), which matches only queries holding live
      observers. `useSession()` has exactly ONE consumer app-wide —
      `RequireSession` (src/App.tsx:31) — and `/login` is a SIBLING of that
      layout route, not a child, so while the login form is on screen the
      session query has zero observers and is INACTIVE. The call therefore marks
      the query stale, refetches nothing, and resolves immediately. The `await`
      that was meant to guarantee "the session cache is up to date before we
      hand off to the gate" silently guarantees nothing.

  (B) CONTRIBUTING, in the gate — `RequireSession` (src/App.tsx:34-35) decides
      from cached data alone: `isPending` is false the moment ANY value is
      cached, including `null`, so a stale `null` with a re-probe in flight is
      indistinguishable from a confirmed signed-out state and it returns
      `<Navigate to="/login" replace />` on its very first render.

  Sequence: a cold open at `/` (the PWA manifest `start_url`) or a Settings
  sign-out caches `null` for `['session']`. The user signs in; `login()` succeeds
  and populates `pb.authStore`; the no-op invalidate resolves; `navigate('/')`
  mounts the gate; the gate reads the still-stale `null` and bounces straight
  back to `/login`, REMOUNTING `Login` and resetting its `useState` fields. That
  remount — not the error handler — is why the password clears with no banner:
  nothing ever threw. The gate's own mount-triggered refetch lands a tick later,
  so the second submit finds a live session and is let through.

fix: >
  Make the pre-navigation re-probe actually run, by pinning the refetch filter
  explicitly instead of inheriting the observer-dependent default:
  `invalidateQueries({ queryKey: sessionQueryKey, refetchType: 'all' })` in
  src/routes/Login.tsx. `'all'` includes inactive queries, so `getSession()` runs
  and its result is written to the cache BEFORE the awaited promise resolves and
  `navigate('/')` fires — the gate then reads a live session on its first render.
  This repairs condition (A), the causal defect. Condition (B) is left as-is
  deliberately: the gate correctly reflects its cache, and after (A) is fixed no
  caller reaches `/` with a stale null.
verification: >
  Fix-acceptance guardrail — all applicable signals PASS.
  guardrail_verdict: accepted

  - signal_1_bug_returns_on_revert: PASS. Reverting Login.tsx to the original
    one-line `invalidateQueries({ queryKey: sessionQueryKey })` (diff verified
    before running) reproduces exactly 3 failures — the same three cases, with
    the same empty-password/no-banner DOM. The test therefore pins THIS bug, and
    the fix is what makes it pass.
  - signal_2_regression: PASS. Full suite `npx vitest run` -> 54 files,
    533 tests, 0 failures.
  - signal_3_mutation_at_fix_site: PASS. `refetchType: 'all'` -> `'active'`
    (the inherited default, i.e. the revert) KILLED, 3 failures;
    -> `'none'` KILLED, 3 failures (mutated on the code line only — an earlier
    pass mutated the explanatory comment instead and produced a false
    "survivor", which is why each mutant's diff is now verified before running).
    One survivor, outside the fix delta and documented rather than papered over:
    dropping the pre-existing `await` (`void queryClient.invalidateQueries(...)`)
    leaves all 6 green, because `getSession()` is a SYNCHRONOUS read of
    `pb.authStore` (api/auth.ts:14-20) so the cache write lands in the same
    microtask batch as the navigation. The `await` is defense-in-depth that
    would only become load-bearing if `getSession()` ever went async; the test
    is deliberately NOT strengthened to kill it, since making the mock async
    would assert against behaviour production does not have.
  - signal_4_not_deletion_only: PASS. +17/-1; the change adds an explicit
    option, deletes no behaviour.
  - signal_5_static_gates: PASS. `npx tsc -b` clean (exit 0);
    `npx eslint` clean on both changed files (exit 0).

  oracle_type: specified — the product contract is "one submit with valid
  credentials signs you in"; the assertions check the observable outcome
  (landing on the protected screen) plus the cache invariant behind it, not an
  implicit no-crash.

  Regression test: src/routes/Login.flows.test.tsx (6 cases). Boundary
  neighbours around the defect's equivalence class are covered: cached-null
  (the failing class) via the cold-bounce and real-sign-out paths, NO-cache
  (the adjacent class that always worked -> gate sits in `isPending`, must not
  regress), and the rejection path (banner renders, no session cached) which
  guards against a "fix" that navigates unconditionally.

files_changed:
  - "src/routes/Login.tsx: pass `refetchType: 'all'` to the pre-navigation session invalidation so the re-probe actually runs against the observer-less query"
  - "src/routes/Login.flows.test.tsx: NEW regression test (6 cases) covering the auth-gate handoff; the one screen that had no rendered-flow coverage"
  - "src/App.tsx: export `RequireSession` so the regression test drives the REAL gate rather than a stand-in (verified load-bearing — without it tsc emits TS2614 and all 6 cases fail)"

human_verification: >
  CONFIRMED FIXED by the user against the live production deploy on both
  reported repro paths (cold PWA open at the `/` start_url, and sign-out ->
  sign-in), each signing in on a single submit.

commit: 96896ed — "fix(login): refetch the session on inactive queries so sign-in takes one submit"
