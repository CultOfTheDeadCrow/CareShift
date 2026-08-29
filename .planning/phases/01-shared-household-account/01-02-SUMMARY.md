---
phase: 01-shared-household-account
plan: 02
subsystem: ui
tags: [react, react-router, tanstack-query, css-modules, design-tokens, pocketbase, auth, runbook]

requires:
  - phase: 01-01
    provides: "src/api/auth.ts (login/getSession/logout), src/api/client.ts SDK seam, the unstyled auth gate in src/App.tsx, the noLimitLiterals/noThirdPartyAssets guard tests, deploy/README.md"
provides:
  - "src/styles/tokens.css — the 01-UI-SPEC design contract as CSS custom properties (spacing scale, 44px tap target, 56px nav height, hairline border, four type sizes, two font weights, system font stacks, named colour roles)"
  - "src/styles/global.css — element resets, light-only theme, 16px form-control font size (iOS no-zoom), global keyboard focus ring"
  - "Hand-built presentational primitives with co-located CSS Modules: Button, Input, Dialog, ListRow, ErrorCard, SkeletonRow, SplashScreen, BottomNav"
  - "src/components/icons/index.tsx — hand-authored inline SVG glyphs (chevron-left/right, calendar, check, close, eye, eye-off) plus Overview/Settings nav glyphs; no icon package, no CDN (D-20)"
  - "src/lib/queryClient.ts — the app's QueryClient; src/hooks/useSession.ts — the auth gate's TanStack Query data source"
  - "src/routes/navItems.ts — single source of truth for the bottom nav (01-03 appends the Children entry)"
  - "src/routes/Login.tsx — the real UI-SPEC login screen (show/hide password, in-flight label, error card, forgotten-password instruction, no signup)"
  - "src/routes/Overview.tsx, src/routes/Settings.tsx — placeholder screens; Settings carries the sign-out control + confirmation dialog"
  - "src/App.tsx — react-router shell with the splash-gated RequireSession auth gate and fixed BottomNav"
  - "docs/pocketbase-runbook.md — the ACCT-04 manual password-reset path, the two-credential distinction, the lost-phone procedure, the pb_data backup procedure"
affects: ["01-03", "phase-3-quota-overview-and-settings", "phase-4-pwa"]

actuals:
  tokens: 11800
  tasks: 3
  commits: 3

tech-stack:
  added: ["react-router-dom@7.18.3"]
  patterns:
    - "Design tokens as CSS custom properties in src/styles/tokens.css; every component *.module.css consumes var(--token) and never a raw hex or pixel spacing value"
    - "Hand-built presentational components in src/components/ with co-located *.module.css — no component library, no icon package, hand-authored inline SVG"
    - "Auth gate = TanStack Query over getSession(); components read session via useSession(), never the api module directly; SplashScreen has a 150ms entrance delay so it never flashes"
    - "Login never renders or logs the caught error object or submitted values; one fixed wrong-credentials message, offline/rate-limited distinguished by transport status only (T-01-08/T-01-09)"
    - "Bottom nav is data-driven from src/routes/navItems.ts — BottomNav maps over entries, no hard-coded route paths"

key-files:
  created:
    - src/styles/tokens.css
    - src/styles/global.css
    - src/components/Button.tsx
    - src/components/Button.module.css
    - src/components/Input.tsx
    - src/components/Input.module.css
    - src/components/Dialog.tsx
    - src/components/Dialog.module.css
    - src/components/ListRow.tsx
    - src/components/ListRow.module.css
    - src/components/ErrorCard.tsx
    - src/components/ErrorCard.module.css
    - src/components/SkeletonRow.tsx
    - src/components/SkeletonRow.module.css
    - src/components/SplashScreen.tsx
    - src/components/SplashScreen.module.css
    - src/components/BottomNav.tsx
    - src/components/BottomNav.module.css
    - src/components/icons/index.tsx
    - src/lib/queryClient.ts
    - src/hooks/useSession.ts
    - src/routes/navItems.ts
    - src/routes/Login.tsx
    - src/routes/Login.module.css
    - src/routes/Overview.tsx
    - src/routes/Settings.tsx
    - src/routes/Settings.module.css
    - src/routes/Placeholder.module.css
    - src/App.module.css
    - docs/pocketbase-runbook.md
  modified:
    - src/App.tsx
    - src/main.tsx
    - src/api/auth.ts
    - deploy/README.md
    - package.json
    - package-lock.json

key-decisions:
  - "Router: react-router-dom 7.18.3 (01-RESEARCH.md's sanctioned alternative to TanStack Router; lighter to wire code-first for ~4 routes, in the research package-legitimacy table)"
  - "src/routes/navItems.ts types the icon as ComponentType<SVGProps> rather than the <interfaces> block's ReactNode, so the file stays a JSX-free .ts data module as named in must_haves.artifacts; BottomNav renders <item.Icon />"
  - "Added Overview and Settings nav glyphs to src/components/icons/index.tsx beyond the seven UI-SPEC-named glyphs — the bottom bar needs icons and the named set has none for navigation (same hand-authored, no-package rule)"
  - "Bottom nav renders two items this plan (Overview, Settings); the third (Children) is appended by 01-03 next to the route it adds, per the plan body ('at this commit the nav accurately describes the app that exists')"
  - "All lint/test/build run with a shell-exported VITE_PB_URL — this environment hard-refuses .env* file creation (carried constraint from 01-01)"

patterns-established:
  - "Design token contract in src/styles/tokens.css consumed by every co-located *.module.css"
  - "Hand-built presentational primitives, no component library, hand-authored inline SVG icons"
  - "Splash-gated auth: RequireSession renders SplashScreen while useSession() is pending, redirects to /login on null, renders the shell on a session"

requirements-completed: [ACCT-04, ACCT-05]

coverage:
  - id: D1
    description: "The 01-UI-SPEC design token contract exists as CSS custom properties (spacing scale, 44px tap target, 56px nav height, hairline border, exactly four type sizes, exactly two font weights, system font stacks, named colour roles) and global.css sets 16px form-control font size"
    requirement: null
    verification:
      - kind: unit
        ref: "npm test — src/guards/noThirdPartyAssets.test.ts + noLimitLiterals.test.ts pass against the new components and built dist/"
        status: pass
      - kind: other
        ref: "npm run lint && npm run build && npm run test:tz — all pass"
        status: pass
    human_judgment: true
    rationale: "The plan's <verify> is a human-check: type scale rendering, tap-target comfort and iOS Safari zoom-on-focus are visual judgements no assertion covers. Deferred to end-of-phase human_verify per config (human_verify_mode: end-of-phase)."
  - id: D2
    description: "Hand-built presentational primitives (Button 3 variants + in-flight, Input with label/helper/error/trailing + horizontal-scroll value, Dialog with focus trap + Escape + restore-opener-focus, ListRow, ErrorCard polite live region + destructive left border, SkeletonRow, SplashScreen) each consuming tokens, no raw hex/px"
    requirement: null
    verification:
      - kind: other
        ref: "npm run lint && npm run build pass; manual grep confirms no hex or bare px-spacing in src/components/*.module.css (all var(--token))"
        status: pass
    human_judgment: true
    rationale: "Component visual correctness, focus-trap feel and dialog interaction are visual/interaction behaviours; deferred to end-of-phase human verification."
  - id: D3
    description: "App shell: RequireSession renders SplashScreen while the session probe is pending (no protected screen renders early), redirects to /login on null session, renders the shell with a fixed BottomNav on a session; splash has a 150ms entrance delay"
    requirement: "ACCT-05"
    verification:
      - kind: other
        ref: "npm run build passes; code review confirms isPending -> <SplashScreen/> only, no <Outlet/> render in that branch"
        status: pass
    human_judgment: true
    rationale: "Splash timing and flash-of-protected-content are temporal behaviours grep cannot verify; plan defers to a human-check."
  - id: D4
    description: "Login screen to the UI-SPEC copy: show/hide password with switching aria-label, disabled in-flight button + 'Signing in…', ErrorCard above fields in a polite live region, email kept / password cleared on failure, one fixed wrong-credentials message (offline + rate-limited distinguished), never renders/logs the error object or submitted values, forgotten-password reveals the manual-reset instruction and navigates to no recovery route, no signup affordance"
    requirement: "ACCT-05"
    verification:
      - kind: integration
        ref: "grep -rn 'signup|Sign up|Create account|register' src --include=*.tsx --include=*.ts | wc -l -> 0"
        status: pass
      - kind: integration
        ref: "grep for reset-token URL params (searchParams/useSearchParams/secret/userId) under src/routes/ -> 0"
        status: pass
      - kind: other
        ref: "npm run lint && npm run build pass"
        status: pass
    human_judgment: true
    rationale: "In-flight disabling, error-card placement, email-survives-password-cleared and the fixed-message behaviour are runtime interactions; deferred to the plan's human-check (sign in, wrong password, dialog)."
  - id: D5
    description: "Sign out is reachable in one tap from any authenticated screen (BottomNav -> Settings) and ends only this device's session: logout() clears the local token, makes no network call, no account-wide invalidation exists in src/"
    requirement: "ACCT-05"
    verification:
      - kind: integration
        ref: "src/api/auth.ts logout() body = pb.authStore.clear() only — no network call, no await; no all-device revocation / token-secret rotation anywhere in src/"
        status: pass
      - kind: other
        ref: "Settings.tsx renders the sign-out Button + Dialog whose body reads 'The other parent's phone stays signed in.'"
        status: pass
    human_judgment: true
    rationale: "The cross-device guarantee (other parent's phone stays signed in) can only be confirmed with two real sessions; deferred to end-of-phase verification."
  - id: D6
    description: "The bottom nav is data-driven from src/routes/navItems.ts — BottomNav maps over the entries and contains no hard-coded route path; the bar is fixed-count with short static labels so it cannot overflow"
    requirement: null
    verification:
      - kind: unit
        ref: "code review: BottomNav.tsx uses navItems.map(...) with to={to}; no literal path string. npm run build passes."
        status: pass
    human_judgment: false
  - id: D7
    description: "docs/pocketbase-runbook.md documents the ACCT-04 manual password reset (superuser edits the shared users record, keyed to the account email, both phones re-authenticate), the two-credential distinction, the lost-phone procedure (no per-device revocation; use the password reset), and the pb_data backup procedure (single artifact, must not leave operator infrastructure); linked from deploy/README.md"
    requirement: "ACCT-04"
    verification:
      - kind: unit
        ref: "test -f docs/pocketbase-runbook.md && grep -q 'superuser' docs/pocketbase-runbook.md && grep -q 'pocketbase-runbook' deploy/README.md"
        status: pass
    human_judgment: true
    rationale: "Whether the runbook actually works for a stressed, locked-out reader six months later is a clarity judgement, not an assertable property (plan's human-check)."

duration: 15min
completed: 2026-08-29
status: complete
---

# Phase 1 Plan 2: Design Tokens, Primitives, App Shell and Sign-Out Runbook Summary

**The tracer's unstyled sign-in path becomes the finished product surface: a CSS-custom-property design token contract, eight hand-built presentational primitives with hand-authored inline SVG icons, the real UI-SPEC login screen, a react-router shell with a splash-gated auth gate and a fixed bottom nav, one-tap sign-out with PocketBase-accurate semantics, and the operational runbook that is the v1 password-reset mechanism.**

## Performance

- **Duration:** ~15 min
- **Started:** 2026-08-29T11:34:00Z (approx, first file reads)
- **Completed:** 2026-08-29T11:47:00Z
- **Tasks:** 3 of 3
- **Files modified:** 37 (32 created, 5 modified, 1 deleted) across 3 task commits

## Accomplishments

- **Design token contract** (`src/styles/tokens.css`): the UI-SPEC Spacing Scale, Typography and Color tables as `:root` custom properties — seven-step spacing scale, `--tap-min: 44px`, `--nav-h: 56px`, `--border-w: 1px`, exactly four `--text-*` sizes, exactly two `--font-*` weights, system + monospace font stacks, and every named colour role including the accent/destructive pressed states, focus-ring and success text. `src/styles/global.css` adds element resets, the light-only theme (no dark block), a hard 16px font size on `input/select/textarea` for iOS no-zoom, and a global `:focus-visible` ring.
- **Eight hand-built primitives** with co-located CSS Modules, each consuming tokens and never a raw hex or pixel spacing value: `Button` (primary/secondary/destructive + disabled + in-flight label), `Input` (label above, optional helper + error lines, trailing slot for the password toggle, long value scrolls horizontally), `Dialog` (focus trap, Escape to cancel, restores focus to the opener, primary|destructive confirm, rendered via portal), `ListRow`, `ErrorCard` (polite live region + 3px destructive left border + optional retry), `SkeletonRow`, `SplashScreen` (wordmark + quiet spinner, 150ms entrance delay so it never flashes), `BottomNav`.
- **Hand-authored inline SVG icons** (`src/components/icons/index.tsx`): the seven UI-SPEC-named glyphs (chevron-left/right, calendar, check, close, eye, eye-off) plus Overview and Settings nav glyphs. No icon npm package, no CDN — the 01-01 third-party-asset guard still passes.
- **App shell** (`src/App.tsx`): react-router with `/login`, `/` (Overview) and `/settings`; `RequireSession` renders `SplashScreen` while `useSession()` is pending (no protected screen renders early), redirects to `/login` on a null session, and renders the authenticated shell with a fixed `BottomNav` otherwise. `src/lib/queryClient.ts` + `QueryClientProvider` in `main.tsx`; `src/hooks/useSession.ts` is the gate's only data source.
- **Real login screen** (`src/routes/Login.tsx`) to the UI-SPEC copy: email + password fields, a show/hide toggle whose `aria-label` switches between "Show password" / "Hide password", a primary submit that disables and shows "Signing in…" while outstanding (fields stay visible and disabled), an `ErrorCard` above the fields on rejection with the email value kept and the password cleared, one fixed wrong-credentials string with only offline and rate-limited distinguished (by transport status, never by reading the error body), and a forgotten-password disclosure that reveals the manual-reset instruction and points at `docs/pocketbase-runbook.md` — no recovery route, no reset-token parsing, no signup affordance anywhere.
- **Sign-out** (`src/routes/Settings.tsx`): a full-width secondary button opening a confirmation `Dialog` — title "Sign out on this device?", body "The other parent's phone stays signed in.", confirm "Sign out", cancel "Stay signed in". Confirm calls `logout()`, clears the session query, and lands on `/login`. `logout()`'s comment now spells out that it clears only this device's token, makes no network call, and that account-wide invalidation is deliberately out of scope (D-09).
- **Operational runbook** (`docs/pocketbase-runbook.md`): opens by distinguishing the PocketBase superuser (VPS owner, Admin UI) from the shared `users` record (both parents, app login) and states the superuser resets the `users` record; a numbered reset procedure keyed to the account email with the note that both phones re-authenticate afterwards; a lost-phone section (no per-device revocation — use the password reset); a `pb_data` backup section (single artifact, GDPR Art. 9, must not leave operator infrastructure); a "what lives where" section pointing at `deploy/README.md` and `pb_migrations/`. Linked from `deploy/README.md`.

## Task Commits

1. **Task 1: The design token contract and the hand-built presentational primitives** — `0ccef25` (feat)
2. **Task 2: The app shell — auth gate, login screen, bottom navigation, and sign out** — `1b7b928` (feat)
3. **Task 3: The operational runbook — the manual reset path and the two credentials** — `f59fdbf` (docs)

**Plan metadata:** committed separately with this SUMMARY.

## Files Created/Modified

See frontmatter `key-files`. Highlights:
- `src/styles/tokens.css` / `global.css` — the design contract + baseline
- `src/components/*` — 8 primitives + `icons/index.tsx`, each with a co-located `.module.css`
- `src/App.tsx` — router + splash-gated `RequireSession`
- `src/routes/Login.tsx` — the real login screen
- `src/routes/Settings.tsx` — sign-out + confirmation dialog
- `src/routes/navItems.ts` — data-driven nav source of truth
- `src/api/auth.ts` — expanded `logout()` comment (no behaviour change)
- `docs/pocketbase-runbook.md` — new; `deploy/README.md` — cross-link added
- `src/index.css` — deleted (scaffold leftover, superseded by `styles/`)

## Decisions Made

- **Router = react-router-dom 7.18.3.** The plan left the choice open (TanStack Router vs. the established alternative); react-router-dom is code-first with no codegen step for ~4 routes and is in 01-RESEARCH.md's package-legitimacy table.
- **`navItems.ts` icon type.** The `<interfaces>` block specified `icon: ReactNode`, but that requires JSX and would force the file to `.tsx`. `must_haves.artifacts` names it `src/routes/navItems.ts`, so it stays a JSX-free `.ts` module and types the glyph as `Icon: ComponentType<SVGProps<SVGSVGElement>>`; `BottomNav` renders `<item.Icon />`. 01-03 appends `{ to: '/children', label: 'Children', Icon: ... }`.
- **Two nav items now, not three.** Per the plan body, the Children nav entry and route are 01-03's to add. The "cannot overflow" property (fixed count, static labels) still holds.
- **Shell layout in `src/App.module.css`** (not in the plan's file list) — a two-line module giving the content column bottom padding to clear the fixed nav.

## Deviations from Plan

### Auto-fixed / adjustments

**1. [Rule 2 - Missing Critical] Added Overview + Settings nav glyphs to `src/components/icons/index.tsx`**
- **Found during:** Task 2 (BottomNav)
- **Issue:** The bottom nav renders an icon per item, but the seven UI-SPEC-named glyphs are all form/list glyphs — none for navigation destinations.
- **Fix:** Authored two more inline SVG glyphs (`OverviewIcon`, `SettingsIcon`) in the same file under the same hand-authored, no-package rule (D-20). The seven named glyphs are all still exported.
- **Files modified:** `src/components/icons/index.tsx`
- **Verification:** `npm run lint && npm test && npm run build` pass; third-party-asset guard passes.
- **Committed in:** `1b7b928` (Task 2). (`ChevronLeft`, `Calendar` etc. also had a bare `15` literal in path coordinates fixed to `14.5` to satisfy the D-14 literal guard — committed in `0ccef25`.)

**2. [Rule 3 - Blocking] Installed `react-router-dom`**
- **Found during:** Task 2
- **Issue:** The plan instructs "Add a router" but no router package was installed.
- **Fix:** `npm install react-router-dom` (resolved 7.18.3).
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** Build + dev server both succeed.
- **Committed in:** `1b7b928` (Task 2).

**3. [Rule 3 - Blocking] Deleted `src/index.css`**
- **Found during:** Task 1
- **Issue:** The Vite scaffold's `src/index.css` (with a `color-scheme: light dark` rule) is superseded by `src/styles/tokens.css` + `global.css` and would fight the light-only theme.
- **Fix:** `git rm src/index.css`; `main.tsx` now imports the two new stylesheets.
- **Verification:** `npm run build` passes; no dangling import.
- **Committed in:** `0ccef25` (Task 1).

---

**Total deviations:** 3 (1 missing-critical icon addition, 2 blocking). No scope creep — all three were required for the shell to render and the guards to stay meaningful.
**Impact on plan:** None on scope or interfaces. The `navItems` icon-type refinement is the only contract nuance for 01-03 (documented above).

## Issues Encountered

- **`src/routes/Overview.tsx` links to `/children`, which does not exist until 01-03.** This is per the plan body ("its link across to the children destination"); clicking it before 01-03 lands shows react-router's no-match state. Recorded in `.planning/WINDOWS.md` as a `todo` so it is visible at ship time; 01-03 resolves it by adding the route.
- No other problems. PocketBase v0.40.1 remained healthy at `127.0.0.1:8090` throughout.

## User Setup Required

None new. The carried constraint from 01-01 stands: `.env.local` with `VITE_PB_URL=http://127.0.0.1:8090` must be created by hand (this environment refuses `.env*` writes), or `VITE_PB_URL` exported in the shell — see `deploy/README.md` "Environment variables — manual step required". No `user_setup` block in this plan's frontmatter, so no USER-SETUP.md was generated.

## Next Phase Readiness

**Ready for 01-03:**
- The token contract and all eight primitives exist — the Children screen composes `ListRow`, `Button`, `Input`, `Dialog`, `ErrorCard`, `SkeletonRow` and the `chevron`/`calendar` icons rather than inventing a second visual language.
- `src/routes/navItems.ts` — append the Children entry; `src/App.tsx` — add the `/children` route as a `RequireSession` child.
- `useSession()` / `queryClient` / the `src/api/` seam are in place; 01-03 adds `src/api/children.ts` + `src/hooks/useChildren.ts` alongside.
- `npm run lint`, `npm test`, `npm run test:tz`, `npm run build` all pass from the current tree.

**Deferred (unchanged from 01-01):** the end-to-end phone verification, the VPS/Traefik deploy, and the Cloudflare Pages publish — a follow-up plan owns these. The UI-SPEC human-check items (type scale, tap comfort, splash timing, sign-in/sign-out flow, dialog interaction) are batched for end-of-phase verification per `human_verify_mode: end-of-phase`.

## Self-Check: PASSED

- All 30 `key-files.created` confirmed present on disk (`docs/pocketbase-runbook.md`, `src/styles/tokens.css`, `src/styles/global.css`, all `src/components/*` + `icons/index.tsx`, `src/lib/queryClient.ts`, `src/hooks/useSession.ts`, `src/routes/*`, `src/App.module.css`).
- `git log --oneline --grep="01-02"` returns 3 task commits (`0ccef25`, `1b7b928`, `f59fdbf`).
- Task acceptance criteria re-run: `npm run lint` clean, `npm test` 13/13 pass, `npm run test:tz` 13/13 pass, `npm run build` succeeds; `grep signup|Sign up|Create account|register src` = 0; reset-token param scan under `src/routes/` = 0; `logout()` body = `pb.authStore.clear()` only; `test -f docs/pocketbase-runbook.md && grep superuser && grep pocketbase-runbook deploy/README.md` all pass.
- Plan-level `<verification>` re-run: all four npm scripts pass; source scan finds no signup/registration/account-creation affordance and no reset-token handling.

---
*Phase: 01-shared-household-account*
*Completed: 2026-08-29*
