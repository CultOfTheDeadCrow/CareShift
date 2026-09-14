# GSD Debug Knowledge Base

Resolved debug sessions. Used by `gsd-debugger` to surface known-pattern hypotheses at the start of new investigations.

---

## login-requires-two-submits — Sign-in silently required two submits: the first cleared the password field with no error and no navigation

- **Date:** 2026-09-14
- **Error patterns:** no error message, no error banner, silent failure, password field cleared, form fields reset, no navigation after success, requires two submits, second attempt works, stale cache, invalidateQueries no-op, inactive query, TanStack Query refetchType, auth gate redirect loop, bounce back to /login, component remount
- **Root cause(s):** (A) PRIMARY — `Login.handleSubmit` awaited `invalidateQueries({ queryKey: sessionQueryKey })`, but TanStack Query v5 defaults an invalidation's refetch filter to `type: 'active'` (query-core `queryClient.js:143`), which matches only queries holding live observers; `useSession()` has exactly one consumer app-wide (`RequireSession`) and `/login` is a SIBLING of that layout route, so the session query is INACTIVE there — the call refetched nothing and the `await` resolved instantly, guaranteeing nothing; (B) CONTRIBUTING — `RequireSession` decides from cached data alone (`isPending` is false as soon as ANY value is cached, including `null`), so a stale `null` with a re-probe in flight is indistinguishable from a confirmed signed-out state. Both conditions were required (AND-gate): a cold open at the PWA `start_url` `/` or a `/settings` sign-out cached `null`, the no-op invalidate resolved, `navigate('/')` handed the gate that stale `null`, and the gate bounced back to `/login`, REMOUNTING `Login` and resetting its `useState` fields. Nothing ever threw — which is why the password cleared with no banner.
- **Fix:** Pin the refetch filter explicitly: `invalidateQueries({ queryKey: sessionQueryKey, refetchType: 'all' })` in `src/routes/Login.tsx`. `'all'` includes inactive queries, so `getSession()` actually runs and its result lands in the cache before the awaited promise resolves and `navigate('/')` fires. Condition (B) left as-is deliberately — the gate correctly reflects its cache, and post-fix no caller reaches `/` with a stale null.
- **Files changed:** src/routes/Login.tsx, src/routes/Login.flows.test.tsx (new), src/App.tsx (export `RequireSession` so the test drives the real gate)
- **Why not caught:** No gate existed for this class. Flow tests existed for Children, History, Log, Overview, Settings and YearSummary — Login was the ONE screen with zero rendered-flow coverage, and `RequireSession` had no test anywhere. Typecheck could not catch it (`refetchType` is optional and the default is type-valid); lint could not catch it; code review did not, because the code *reads* correct — the bug lives in a library default that is invisible at the call site.
- **Recurrence guard:** Regression test `src/routes/Login.flows.test.tsx` — "sign-in hands off to the auth gate on the FIRST submit" (6 cases, driving the REAL `RequireSession` gate, not a stand-in). Covers the failing class (cached-null via the cold `/` -> `/login` bounce and via a real sign-out), the adjacent always-worked class (no cache entry -> gate sits in `isPending`), and the rejection path (banner renders, no session cached) which blocks a "fix" that navigates unconditionally. Mutation-verified: `'all'` -> `'active'` or `'none'` both kill the test. Plus a load-bearing comment at the call site in `Login.tsx` explaining why `refetchType` is spelled out, so it is not "simplified" away later.

### Generalizable pattern

**Symptom shape:** form fields reset with NO error banner and no navigation, on a screen whose submit handler is `try { await …; navigate(…) } catch { setError(…) }`.

If the only code path that clears a field lives in a `catch` that ALWAYS also sets a visible error, then "field cleared + no banner" is logically impossible via that path — the field is clearing through a component REMOUNT (fresh `useState`), not through the error handler. Stop investigating the network/server/error-classification layer and go look for unexpected re-navigation. This single deduction eliminated three of the four starting hypotheses (service worker race, `login()` throwing past the catch, PocketBase rate limiter) before any of them was tested.

**Companion trap:** `await queryClient.invalidateQueries(...)` is NOT a guarantee that the data was refetched. It only awaits queries matching `refetchType` (default `'active'` = has observers). Awaiting it from a route where nobody is subscribed to that query is a silent no-op. Whenever an invalidate is awaited *specifically to freshen a cache before navigating*, pass `refetchType: 'all'` — and check whether the query has an observer on the screen you are calling from.

---
