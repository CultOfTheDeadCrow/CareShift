# Phase 1: Shared Household Account - Pattern Map

**Mapped:** 2026-08-27
**Files analyzed:** 34 new files (greenfield scaffold)
**Analogs found:** 0 / 34 — **GREENFIELD REPOSITORY, NO EXISTING CODE**

> `git ls-files` shows only `.planning/` and `.claude/` markdown. There is no `src/`,
> no `package.json`, no application code. **Every file below is NEW — no existing
> analog.** The planner must NOT treat anything as "extending" existing code.
>
> The canonical templates are the code blocks in **01-RESEARCH.md** ("Architecture
> Patterns" §§ Pattern 1–5, lines 229–428; "Code Examples" lines 530–576) and the
> **01-UI-SPEC.md** contract. Executors adapt those blocks; they do not invent a
> new structure. Cited line numbers below refer to `01-RESEARCH.md` unless noted.

---

## File Classification

All match quality = **NEW — no existing analog (greenfield)**. "Reference to follow"
is the in-repo doc + line range the executor copies from.

### Config / schema / infra

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `appwrite.config.json` | config (schema-as-code) | n/a (declarative) | RESEARCH Pattern 4, lines 359–406 (`children`/`parents`/`year_configs` tables, `string` size-10 date columns, `rowSecurity:false`, unique `year` index, no `delete` permission). Confirm keys via `appwrite init project` first (A1, line 612). |
| `scripts/seed.mjs` | utility (one-shot script) | batch write | RESEARCH Pattern 5, lines 410–428 (`node-appwrite` + server API key, `upsert` catching `e.code === 409`, seed `parent-a`/`parent-b`, `yc-2026` = 15/35). |
| `.env.local` | config | n/a | RESEARCH structure lines 191, 467 — `VITE_APPWRITE_ENDPOINT` / `VITE_APPWRITE_PROJECT_ID` / `VITE_APPWRITE_DATABASE_ID` only. NEVER the API key (Pitfall 9, lines 517–519). |
| `.env.seed` | config | n/a | Separate gitignored file, `APPWRITE_API_KEY` (non-`VITE_`), used only by `scripts/` (lines 192, 441). |
| `public/_redirects` | config | n/a | RESEARCH lines 193, 526–528 + "Don't Hand-Roll" line 453 — exact content `/*  /index.html  200`; must be in `public/` so Vite copies to `dist/`. |
| `public/fonts/` (or none) | asset | n/a | UI-SPEC "Font" row — system font stack, **no webfont**; folder may be omitted entirely. D-20 forbids third-party fonts. |
| `vite.config.ts` | config | n/a | `npm create vite` react-ts default + `@vitejs/plugin-react`. **No `vite-plugin-pwa`** (D-05, anti-pattern line 438). Add Vitest config (`test.environment: 'jsdom'`). |
| `package.json` | config | n/a | RESEARCH "Installation" lines 81–90 (deps) + "Code Examples" lines 558–560 (`test` + `test:tz` scripts using `cross-env TZ=America/Los_Angeles`). |
| `.nvmrc` / Pages `NODE_VERSION` | config | n/a | RESEARCH Pitfall 10, lines 521–524 — Node `22` or `24` (Vite 8 needs `^20.19 || >=22.12`). |
| `eslint.config.js` | config | n/a | RESEARCH line 68 + Pitfall 6 line 505 — flat config; add `no-restricted-syntax` rule forbidding `15`/`35` numeric literals in `src/`. |
| `docs/appwrite-console.md` | doc | n/a | RESEARCH "Runtime State Inventory" line 465 — record region=Frankfurt, Web platform allow-list (`localhost`, `*.pages.dev`), Auth session length, SMTP sender. Not in git-as-code; document manually. |

### `src/api/` — the SDK seam (D-04: ONLY folder importing `appwrite`)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/api/client.ts` | service (singleton wiring) | n/a | RESEARCH Pattern 1, lines 235–247 — `new Client().setEndpoint().setProject()`, export `account`, `tablesDB`, `DB`. Endpoint from `platform/env`. |
| `src/api/ids.ts` | utility | transform | RESEARCH line 201, 287, A4 line 615 — `newId = () => crypto.randomUUID()`. No `uuid` package (line 76). |
| `src/api/errors.ts` | utility | transform | RESEARCH line 202 — `isConflict(e) => e.code === 409`, `isUnauthorized(e) => e.code === 401`. |
| `src/api/map.ts` | utility (DTO mapper) | transform | RESEARCH Pattern 3, lines 339–350 — `toChild(row)` maps `$id`→`id`, `birth_date`→`birthDate ?? null`, `$createdAt`→`createdAt`. Add `toParent`, `toYearConfig`. |
| `src/api/types.ts` | model (app-owned DTOs) | n/a | RESEARCH lines 353–357 — `Child`, `Parent`, `YearConfig`, `Session`. NOT Appwrite `Models.*`. Fed by `z.infer` from `schemas/` where practical. |
| `src/api/auth.ts` | service | request-response | RESEARCH Pattern 1, lines 249–268 — object-arg SDK: `createEmailPasswordSession({email,password})`, `deleteSession({sessionId:'current'})` (D-09, never `deleteSessions`), `account.get()` catching 401→null, `createRecovery`/`updateRecovery`. Verify `updateRecovery` param count vs installed types (A2, line 613). |
| `src/api/children.ts` | service | CRUD | RESEARCH Pattern 1, lines 271–307 — `listChildren` (`Query.orderAsc('name')`, `.rows.map(toChild)`), `createChild` (client `rowId`, catch 409 → `getRow`), `updateChild`/`archiveChild`(`archived_at: todayYmd()`)/`restoreChild`(`archived_at: null`). |
| `src/api/config.ts` | service | CRUD (read-only in P1) | RESEARCH line 206 — `getYearConfig(year)`, `listParents`. Read-only now; Phase 3 adds writes. Shape the neighbours so Phase 2 only adds `entries.ts` (CONTEXT "Specific Ideas" line 252). |
| `src/api/dates.ts` | utility | transform | RESEARCH Pattern 2, lines 328–333 — `todayYmd()` using local calendar parts, **never** `.toISOString().slice(0,10)` (anti-pattern line 436). |

### `src/schemas/` — zod validation (D-11)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/schemas/date.ts` | utility (validation) | transform | RESEARCH Pattern 2, lines 314–326 — `isValidYmd(s)` via `Date.UTC` round-trip, `ymd` = `z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidYmd)`. |
| `src/schemas/child.ts` | utility (validation) | transform | RESEARCH line 211 — `childInput` (name required, birthDate `ymd.nullable()`), `childPatch`. Name max 100 (matches Appwrite column). |
| `src/schemas/date.test.ts` | test | n/a | RESEARCH "Code Examples" lines 563–575 — leap-year / `2026-13-01` rejection, `todayYmd()` format; runs under `TZ=America/Los_Angeles` via `test:tz`. |

### `src/platform/` — browser-only seam (D-06)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/platform/env.ts` | utility | n/a | RESEARCH line 216 — typed `import.meta.env` access, fail-fast if a `VITE_APPWRITE_*` var is missing. |
| `src/platform/standalone.ts` | utility | n/a | RESEARCH line 217 + CLAUDE.md "Capacitor-ready" — `display-mode: standalone` / `navigator.standalone` detection. Lightly used in P1. |

### `src/hooks/` — TanStack Query wrappers (thin, disposable)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/hooks/useSession.ts` | hook | request-response | RESEARCH "Auth gate" lines 536–543 — `useQuery({ queryKey:['session'], queryFn: getCurrentUser })`. |
| `src/hooks/useChildren.ts` | hook | CRUD | RESEARCH lines 145–148 — `useQuery` for `listChildren` + `useMutation` for create/update/archive/restore, invalidating `['children']`. Never imports `appwrite`. |
| `src/lib/queryClient.ts` | provider (wiring) | n/a | RESEARCH lines 54–56, 78, 224 — `QueryClient` + `persistQueryClient` with `query-sync-storage-persister` backed by `idb-keyval`. Thin — Phase 4 makes offline config-only. |

### `src/routes/` — screens (~5 routes)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/routes/Login.tsx` | component (route) | request-response | UI-SPEC "Login screen" lines 128–135 — title "Sign in", email + password (show/hide toggle), in-flight "Signing in…", "Forgot password?" link, error card above fields `aria-live="polite"`. No signup ever. |
| `src/routes/RecoveryRequest.tsx` | component (route) | request-response | UI-SPEC "Recovery request screen" lines 137–142 — "Reset your password", non-committal success state, back chevron. Calls `requestPasswordReset`. |
| `src/routes/RecoveryReset.tsx` | component (route) | request-response | UI-SPEC "Recovery reset screen" lines 144–151 + RESEARCH lines 547–553 — reads `?userId&secret` via `useSearchParams`, min-12-char validation, expired-link error, redirect to Login with success banner. |
| `src/routes/Children.tsx` | component (route) | CRUD | UI-SPEC "Children screen" lines 153–163 — list rows (name / "Born D MMM YYYY"), Edit link + Archive icon button, inline add/edit form (name required, birthdate optional w/ `YYYY-MM-DD` helper + Clear link), Archived collapsible section w/ Restore, skeleton rows, load-error card + Retry. Uses `useChildren`. |
| `src/routes/Settings.tsx` | component (route) | static + one action | UI-SPEC "Settings placeholder" lines 171–174 — placeholder copy + full-width secondary "Sign out" button with confirm dialog ("Sign out on this device?"). |
| `src/routes/Overview.tsx` | component (route) | static | UI-SPEC "Overview placeholder" lines 176–179 — placeholder copy + optional "Go to Children" link. |
| `src/App.tsx` | provider (router + gate) | n/a | RESEARCH lines 224, 536–543 — router + `RequireSession` gate (null → `<Navigate to="/login">`), splash while session query in flight. |
| `src/main.tsx` | entry | n/a | `npm create vite` default + wrap in `QueryClientProvider` + import `styles/tokens.css` & `styles/global.css`. |

### `src/components/` + `src/styles/` — hand-built presentational (UI-SPEC)

| New File | Role | Data Flow | Reference To Follow |
|----------|------|-----------|---------------------|
| `src/styles/tokens.css` | config (design tokens) | n/a | UI-SPEC "Spacing Scale" lines 34–51, "Typography" lines 56–70, "Color" lines 74–108 — `:root` custom props: `--space-xs..3xl`, `--tap-min:44px`, `--nav-h:56px`, `--text-*`, `--font-*`, `--color-*` (canvas `#F4F6F8`, surface `#FFFFFF`, accent `#1F6FEB`, destructive `#C0362C`, etc.). |
| `src/styles/global.css` | config | n/a | UI-SPEC line 27 — element resets, system font stack, `font-size:16px` on inputs (iOS no-zoom, line 68), light theme only. |
| `src/components/*.tsx` + co-located `*.module.css` | component (presentational) | n/a | UI-SPEC "Design System" lines 22–31 — hand-built, no component library, no Radix/cva. CSS Modules per component. Button (primary/secondary/destructive variants), Input, Dialog, ListRow, BottomNav, SplashScreen, SkeletonRow, ErrorCard. No `appwrite`, no query hooks in components. |
| `src/components/icons/*.tsx` | component (inline SVG) | n/a | UI-SPEC "Icon library" line 25 — hand-authored inline SVG committed to repo: `chevron-left`, `calendar`, `check`, `chevron-right`, `x-close`, `eye`, `eye-off`. No icon npm package, no CDN. |

---

## Shared Patterns

### The `src/api/` SDK seam (D-04)
**Source template:** RESEARCH Pattern 1, lines 229–307.
**Apply to:** every file that touches the backend. `import ... from 'appwrite'` appears
**only** in `src/api/*`. Hooks and components call `src/api` functions and receive
app-owned DTOs (`src/api/types.ts`), never `Models.Row`/`Models.Document`.
**Enforcement:** ESLint `no-restricted-imports` for `appwrite` outside `src/api/`.

### Object-argument SDK calls (Pitfall 1, lines 472–476)
**Source template:** RESEARCH lines 249–307, 431.
**Apply to:** every Appwrite SDK call in `src/api/` and `scripts/seed.mjs`. Always
`{ databaseId, tableId, rowId, data }` — never positional. Every pre-2025 tutorial is
stale.

### Date-as-`"YYYY-MM-DD"`-string (D-11, Pitfall 5, lines 309–333, 498–501)
**Source template:** RESEARCH Pattern 2.
**Apply to:** `appwrite.config.json` (`string` size 10, never `datetime`), `src/api/*`
DTOs, `src/schemas/*`, all routes. Never `new Date("...")`, never `.toISOString().slice(0,10)`.
Validate with `schemas/date.ts` `ymd`. TZ test (`test:tz`) runs from Phase 1.

### Client-generated UUID document IDs (D-12, Pitfall 7, lines 508–511)
**Source template:** RESEARCH lines 286–301.
**Apply to:** every `createRow` call — `rowId = newId()` before the call; treat 409 as
success (fetch + return existing row). Never `ID.unique()`.

### No hard-coded 15 / 35 (D-14, Pitfall 6, lines 503–506)
**Apply to:** all of `src/`. Limits live only in `year_configs` (seeded). ESLint
`no-restricted-syntax` + a Vitest source-grep test. No read surface in P1 but the
literals must not appear.

### Concurrent sessions — logout ends current device only (D-09, Pitfall 8)
**Source template:** RESEARCH line 258.
**Apply to:** `src/api/auth.ts` logout, Settings sign-out. `deleteSession({sessionId:'current'})`,
never `deleteSessions()`.

### API key never in the client bundle (Pitfall 9, D-20)
**Apply to:** env files, `scripts/seed.mjs`. Key is a non-`VITE_` var in `.env.seed`,
used only by `scripts/`. Client ships endpoint + project ID + database ID only.

### EU-only / minimal-deps / no third-party assets (D-20, Pitfall 18)
**Apply to:** `index.html`, `styles/`, `components/icons/`, `package.json`. No Google
Fonts link, no analytics, no Sentry, no icon CDN. System font stack. Hand-authored SVG.

### Design tokens via CSS custom properties (UI-SPEC)
**Source template:** UI-SPEC "Spacing Scale" / "Typography" / "Color" tables.
**Apply to:** every `*.module.css`. Consume `var(--space-*)`, `var(--text-*)`,
`var(--color-*)` from `tokens.css`. Exactly 4 type sizes, 2 weights. Accent `#1F6FEB`
only for the reserved list (UI-SPEC lines 96–101). 44px min tap target.

### Presentational / container split (RESEARCH lines 143–155, 222)
**Apply to:** `src/components/*` are presentational only — no `appwrite`, no query
hooks. Data flows: routes → hooks (`useSession`/`useChildren`) → `src/api/*` → SDK.

---

## No Analog Found

**Every file in this phase.** Greenfield repository — Phase 1 scaffolds the entire
project. There is no prior code to copy patterns from. The planner should direct
executors to the RESEARCH.md code blocks and UI-SPEC.md contract as the canonical
templates:

| Template block | RESEARCH location | Produces |
|----------------|-------------------|----------|
| `client.ts` | Pattern 1, lines 235–247 | `src/api/client.ts` |
| `auth.ts` | Pattern 1, lines 249–268 | `src/api/auth.ts` |
| `children.ts` | Pattern 1, lines 271–307 | `src/api/children.ts` |
| `date.ts` / `dates.ts` | Pattern 2, lines 314–333 | `src/schemas/date.ts`, `src/api/dates.ts` |
| `map.ts` / `types.ts` | Pattern 3, lines 339–357 | `src/api/map.ts`, `src/api/types.ts` |
| `appwrite.config.json` | Pattern 4, lines 363–405 | `appwrite.config.json` |
| `seed.mjs` | Pattern 5, lines 410–428 | `scripts/seed.mjs` |
| Auth gate / recovery route / TZ test | Code Examples, lines 536–575 | `src/App.tsx`, `src/routes/RecoveryReset.tsx`, `src/schemas/date.test.ts` |
| Full UI contract (copy, tokens, states) | 01-UI-SPEC.md (whole file) | all `src/routes/*`, `src/components/*`, `src/styles/*` |

**Assumptions to verify during planning** (RESEARCH lines 610–624): A1 (config JSON
keys — run `appwrite init` first), A2 (`updateRecovery` param count), A3 (`rows` vs
`documents` field), A6 (Frankfurt on Free tier — **blocker if not**, escalate).

---

## Metadata

**Analog search scope:** entire repo — `git ls-files` = `.planning/**` + `.claude/**`
markdown only. No `src/`, no `package.json`, no code of any kind.
**Files scanned:** 0 code files (none exist).
**Pattern extraction date:** 2026-08-27
**Templates source:** 01-RESEARCH.md §§ Architecture Patterns + Code Examples; 01-UI-SPEC.md
