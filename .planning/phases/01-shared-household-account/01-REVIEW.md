---
phase: 01-shared-household-account
reviewed: 2026-08-29T00:00:00Z
depth: standard
files_reviewed: 50
files_reviewed_list:
  - src/App.tsx
  - src/main.tsx
  - src/api/auth.ts
  - src/api/client.ts
  - src/api/children.ts
  - src/api/children.test.ts
  - src/api/config.ts
  - src/api/dates.ts
  - src/api/errors.ts
  - src/api/errors.test.ts
  - src/api/ids.ts
  - src/api/ids.test.ts
  - src/api/map.ts
  - src/api/map.test.ts
  - src/api/types.ts
  - src/platform/env.ts
  - src/schemas/child.ts
  - src/schemas/child.test.ts
  - src/schemas/date.ts
  - src/schemas/date.test.ts
  - src/hooks/useChildren.ts
  - src/hooks/useSession.ts
  - src/lib/queryClient.ts
  - src/lib/childDisplay.ts
  - src/lib/childDisplay.test.ts
  - src/routes/navItems.ts
  - src/routes/Login.tsx
  - src/routes/Children.tsx
  - src/routes/Overview.tsx
  - src/routes/Settings.tsx
  - src/components/BottomNav.tsx
  - src/components/ChildForm.tsx
  - src/components/ArchivedSection.tsx
  - src/components/Dialog.tsx
  - src/components/Button.tsx
  - src/components/Input.tsx
  - src/components/ErrorCard.tsx
  - src/components/ListRow.tsx
  - src/components/SkeletonRow.tsx
  - src/components/SplashScreen.tsx
  - src/components/icons/index.tsx
  - src/guards/migrationRules.test.ts
  - src/guards/noLimitLiterals.test.ts
  - src/guards/noThirdPartyAssets.test.ts
  - pb_migrations/1756400000_users_token_duration.js
  - pb_migrations/1756400100_create_children.js
  - pb_migrations/1756400200_create_parents.js
  - pb_migrations/1756400300_create_year_configs.js
  - pb_migrations/1756400400_seed_parents.js
  - pb_migrations/1756400500_seed_year_config_2026.js
  - eslint.config.js
  - vite.config.ts
findings:
  critical: 1
  warning: 6
  info: 5
  total: 12
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-08-29
**Depth:** standard
**Files Reviewed:** 50
**Status:** issues_found

## Summary

Phase 1 delivers the shared-login auth gate, the children CRUD surface, the API/DTO
seam, and the PocketBase schema/seed migrations. The client-side layering (D-04 seam,
date-as-string handling per D-11, the idempotent-create retry path, error predicates)
is generally careful and well-tested. Date handling in particular is solid — no
`new Date()` slicing anywhere in the display or storage path.

The critical problem is on the server boundary: **nothing in the migrations disables
PocketBase's default open user-registration endpoint.** The collection API rules for
`children` / `parents` / `year_configs` grant full read/write to *any* authenticated
identity (`@request.auth.id != ""`), and the built-in `users` auth collection ships
with a public `createRule` by default. Combined, that means anyone on the internet can
`POST /api/collections/users/records`, authenticate, and read or tamper with the
children's names and birthdates — GDPR Art. 9 special-category data. This directly
contradicts D-07 ("no signup path ever") and the entire single-shared-account model.

Secondary issues cluster around error/stale-state handling in the data layer:
transient refetch failures blank the whole children list, expired sessions are never
re-detected, and mutation error flags stick across form re-opens.

No structural findings block was provided.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Default PocketBase user-registration endpoint is left open — self-registration grants full access to Art. 9 child data

**File:** `pb_migrations/1756400000_users_token_duration.js` (the only `users`-collection migration); `pb_migrations/1756400100_create_children.js:31-35`; `pb_migrations/1756400200_create_parents.js:17-21`; `pb_migrations/1756400300_create_year_configs.js:27-31`

**Issue:**
The three data collections use `listRule: '@request.auth.id != ""'` (and the same for
`view`/`create`/`update`). That expression is satisfied by *any* authenticated record
in *any* auth collection — it does not pin access to the one shared household account.

The built-in `users` auth collection created by PocketBase ships with
`createRule = ""` (public self-service registration enabled) and no
`onlyVerified`/verified-rule gate. No migration in `pb_migrations/` changes that —
`1756400000_users_token_duration.js` only sets `authToken.duration`. The runbook
(`docs/pocketbase-runbook.md:23`) states the account is created "Once, via the Admin
UI" and D-07 says "no signup path ever," but the endpoint that enables signup is never
closed.

Consequence: an unauthenticated attacker can
`POST /api/collections/users/records` with `{email, password, passwordConfirm}`,
immediately `authWithPassword`, and then list/create/update every `children` row —
exfiltrating or corrupting children's names and birthdates (and, from Phase 2,
sick-day health records). CORS `--origins` (configured in `deploy/`) does not stop a
direct API client. This is a broken-access-control / authorization-gap vulnerability
on special-category data.

**Fix:**
Add a migration that closes registration on the `users` collection, and tighten the
data-collection rules so they only accept the `users` collection (not merely "any
auth"):

```js
/// <reference path="../pb_data/types.d.ts" />
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.createRule = null;        // no self-service registration (D-07)
    users.listRule = null;          // the app never lists users
    users.viewRule = "id = @request.auth.id";
    users.manageRule = null;
    // Disable any OAuth2 providers unless explicitly wanted:
    users.oauth2.enabled = false;
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.createRule = "";          // restore PB default
    app.save(users);
  },
);
```

And in each data collection, replace `@request.auth.id != ""` with a rule that also
constrains the auth collection, e.g.
`@request.auth.collectionName = "users"`. Then verify against the running instance
that `POST /api/collections/users/records` returns 403. Also extend
`src/guards/migrationRules.test.ts` to assert the `users` migration sets
`createRule` to `null` (see WR-06).

## Warnings

### WR-01: A transient children-list refetch failure blanks the entire list instead of showing cached data

**File:** `src/routes/Children.tsx:84-86, 88`
**Issue:**
`useChildren()` sets `staleTime: 0` + `refetchOnWindowFocus: true` + `refetchOnMount:
true`, and the global client sets `retry: 1`. After a successful load, any failed
background refetch (window refocus on a spotty connection, brief offline) flips the
query to `status: 'error'`. `Children.tsx` then renders `{isError ? <ErrorCard> :
null}` and gates the whole list behind `{!isPending && !isError ? (...) : null}` — so
a perfectly good cached list is replaced by a full-screen "Couldn't load your
children" card. Offline *viewing* of last-synced data is a stated core value, and this
defeats it even before Phase 4 cache persistence.
**Fix:**
Only show the blocking error card when there is no data to show; otherwise keep
rendering `data` and surface the refetch failure non-destructively (a small inline
banner). e.g. `const hardError = isError && !data;` and render the list whenever
`data` is present.

### WR-02: Expired or cross-tab-invalidated session is never re-detected

**File:** `src/hooks/useSession.ts:16-22`; `src/api/children.ts:27-35`; `src/api/errors.ts:57-59`
**Issue:**
`useSession` uses `staleTime: Infinity` and is only re-probed via explicit
`invalidateQueries`/`setQueryData` on login and logout. When the 90-day token
expires, or the other tab calls `pb.authStore.clear()` (which propagates via the
storage event and empties this tab's auth store), `RequireSession` keeps rendering the
authenticated shell. The children query then 401s, and because `listChildren` does not
special-case 401 (`isUnauthorized` exists but is only used in `config.ts`), the user
sees "Couldn't load your children. Check your connection" — a misleading message — and
is never routed back to `/login`.
**Fix:**
In the children API (or a query `onError`/global cache callback), detect
`isUnauthorized(err)`, call `queryClient.setQueryData(sessionQueryKey, null)` (or
`pb.authStore.clear()` + invalidate), so `RequireSession` redirects. Optionally add a
`storage`-event listener that invalidates `sessionQueryKey` when `pocketbase_auth`
changes.

### WR-03: Mutation error flags stick across form re-open and across children

**File:** `src/routes/Children.tsx:62, 99-100, 148-154`
**Issue:**
`saveFailed={activeMutation.isError}` and `restoreFailed={restore.isError}` are read
straight off the persistent React Query mutation object. If an add fails, the user
cancels (`setForm(null)`) and reopens the add form, `add.isError` is still `true`, so
a fresh form shows "Couldn't save. Check your connection and try again." before the
user has done anything. Same for `edit` when switching from a failed edit of child A
to editing child B (the `key` prop resets `ChildForm`'s internal state but not the
mutation flag), and for `restore` across different archived children.
**Fix:**
Reset the relevant mutation when opening/closing a form or switching targets:
`add.reset()` / `edit.reset()` in the `setForm` handlers, `restore.reset()` before
`restore.mutate(id)` for a new id. Or track failure per form instance in local state
set from the mutation's `onError`.

### WR-04: `listChildren` swallows an abort into an empty array, which can surface a spurious "No children yet"

**File:** `src/api/children.ts:27-35`
**Issue:**
On an `isAbort` rejection the function resolves with `[]`. In most cases React Query
discards a superseded fetch's result, but if the aborted request is the one the active
observer is waiting on (e.g. a refetch cancelled with no newer fetch yet committed),
the query resolves *successfully* with `[]` — `Children.tsx` then renders the
`active.length === 0` empty state ("No children yet", Add prompt) and an empty Archived
list, briefly replacing real data with a "you have nothing" screen. An abort is not a
success.
**Fix:**
Re-throw the abort (`if (isAborted(err)) throw err;`) and let React Query's normal
"ignore cancelled fetch / keep previous data" behavior handle it, or return a rejected
promise with a sentinel the query's `retry`/`onError` recognizes. Do not resolve with
an empty result set.

### WR-05: The D-04 SDK-seam ESLint rule only blocks the bare `pocketbase` specifier, not subpaths

**File:** `eslint.config.js:29-41`
**Issue:**
`no-restricted-imports` with `paths: [{ name: 'pocketbase' }]` matches only the exact
module specifier. `import PocketBase from 'pocketbase/dist/pocketbase.es.mjs'` (or any
other subpath) is not caught, so the single-SDK-instance invariant (D-04) — a
load-bearing architectural and security boundary — can be bypassed without a lint
error.
**Fix:**
Add a `patterns` entry alongside `paths`:
```js
'no-restricted-imports': ['error', {
  paths: [{ name: 'pocketbase', message: '...' }],
  patterns: [{ group: ['pocketbase', 'pocketbase/*'], message: 'PocketBase SDK only in src/api/client.ts (D-04).' }],
}],
```

### WR-06: `migrationRules.test.ts` never audits the `users` collection — the actual auth boundary

**File:** `src/guards/migrationRules.test.ts:33-42`
**Issue:**
`collectionCreatingMigrations()` filters to files containing `new Collection(...)`,
explicitly excluding the `users` token-duration migration. The test's stated promise
is "every collection assigns all five API rules," but the built-in `users` collection
— which is where the CR-01 authorization hole lives — is outside its view. This gives
false confidence that the rule surface is fully locked.
**Fix:**
Add an assertion that a migration touching `users` sets `createRule` to `null`
(disable self-registration), and ideally that the data collections' rules reference a
specific auth collection rather than the unqualified `@request.auth.id != ""`.

## Info

### IN-01: `newRecordId` has modulo bias toward the first four alphabet characters

**File:** `src/api/ids.ts:19-27`
**Issue:**
`bytes[i] % ALPHABET.length` with a 256-value byte and a 36-char alphabet: 256 = 7·36
+ 4, so indices 0–3 (`a`,`b`,`c`,`d`) are ~14% more likely than the rest. Not a
practical collision or security risk at ~77 bits over a household's handful of records,
but it is a real (and trivially avoidable) non-uniformity in a value that doubles as
the idempotency key.
**Fix:**
Use rejection sampling: draw a fresh byte when `byte >= 252` (`Math.floor(256/36)*36`),
or use `crypto.getRandomValues` into a `Uint32Array` and reject the tail.

### IN-02: `isDuplicateId` accepts any 400 carrying a `data.id` field error

**File:** `src/api/errors.ts:41-45`; `src/api/children.ts:56-62`
**Issue:**
The predicate returns true for any 400 with a per-field error under `data.id`, not
only `validation_not_unique`. If a future PocketBase version rejects a client id for a
different reason (e.g. invalid characters/length), `createChild` would treat it as
"already created," call `getOne(id)` which 404s, and throw a confusing not-found error
instead of the real validation message. `newRecordId` always produces a valid id today,
so this is latent, not active.
**Fix:**
Narrow the happy path to `code === 'validation_not_unique'` for the retry, and let
other `data.id` codes propagate as the original error. The comment already notes the
broad match is intentional for version drift — at minimum guard the `getOne` result
and rethrow the original error if it 404s.

### IN-03: No catch-all route and no redirect away from `/login` when already authenticated

**File:** `src/App.tsx:39-49`
**Issue:**
An unknown deep link renders nothing (no `path: '*'` element). Navigating to `/login`
with a live session shows the sign-in form rather than bouncing to `/`.
**Fix:**
Add `{ path: '*', element: <Navigate to="/" replace /> }` and have `Login` redirect to
`/` when `useSession()` returns a session.

### IN-04: The "Archived section stays visible at zero" latch is per-mount and lost on navigation

**File:** `src/routes/Children.tsx:35, 63`
**Issue:**
`archivedThisSession` is component state. Archive a child, restore it, then navigate to
Overview and back: `Children` remounts, the latch resets to `false`, `archived.length`
is `0`, and the Archived section disappears — deviating from the UI-SPEC "remains
visible even at zero." Whether the spec means "for this screen visit" or "for the app
session" should be confirmed.
**Fix:**
If session-scoped visibility is intended, lift the latch to a module-level ref, a
context, or a persisted flag rather than screen-local `useState`.

### IN-05: Unused icon exports

**File:** `src/components/icons/index.tsx:42-81`
**Issue:**
`ChevronLeft`, `Calendar`, `Check`, and `Close` are exported but not imported anywhere
in Phase 1. If they are staged for later phases that is fine; otherwise they are dead
code.
**Fix:**
Drop them until needed, or leave a comment noting the phase that will consume them.

---

_Reviewed: 2026-08-29_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
