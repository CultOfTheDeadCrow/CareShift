---
phase: 01
slug: shared-household-account
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on (high) severity
threats_open: 0
asvs_level: 1
created: 2026-08-29
---

# Phase 01 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.
> Register authored at plan time across `01-01-PLAN.md`, `01-02-PLAN.md`,
> `01-03-PLAN.md`, and the CR-01 remediation plan `260829-sm8-PLAN.md`; verified
> by `gsd-security-auditor` (2026-08-29), not re-derived.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| phone browser → Traefik → PocketBase | Untrusted public input crosses the internet into the VPS; TLS terminates at Traefik on the operator's own hardware | Shared credential, children's names + birthdates (GDPR Art. 9), from Phase 2 sick-day health records |
| internet → PocketBase HTTP API (direct) | Any unauthenticated client can reach every collection endpoint directly; `--origins` CORS restricts browsers only, not API clients | Registration / auth attempts, record reads/writes |
| authenticated identity → data collections | The token a caller holds is what the collection API rules evaluate; "any auth record" ≠ "the household" | All household data |
| public internet → PocketBase superuser Admin UI (`/_/`) | Highest-privilege surface in the system, served by the same process as the data API | Full administrative control |
| browser localStorage → client auth gate | Persisted token is untrusted input to the client-side gate; shared across tabs, outlives server-side token validity | Session token |
| VPS host → `pb_data` volume | All household data and the applied-migrations ledger live in one SQLite file on the host | Everything |
| npm registry → build | Third-party code enters the shipped bundle | — |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-CR01-E | Elevation of Privilege | `users.createRule` (self-registration) | critical | mitigate | `pb_migrations/1756400600_lock_users_collection.js` sets `createRule = null`; live `users.createRule = NULL`; `scripts/verify-auth-lock.sh` check A (anon POST → 403); `migrationRules.test.ts` WR-06 assertions | closed |
| T-01-CR01-I | Information Disclosure | `children` list/view rules | critical | mitigate | `pb_migrations/1756400700_pin_auth_collection.js` pins list/view/create/update to `@request.auth.id != "" && @request.auth.collectionName = "users"` on all 3 data collections; verified live | closed |
| T-01-CR01-T | Tampering | create/update rules on `children`/`parents`/`year_configs` | high | mitigate | Same pin; `deleteRule = null` on all three (verified live) | closed |
| T-01-01 | Spoofing | `auth-with-password` brute force | high | mitigate | `pb_migrations/1756400800_enable_rate_limits.js` sets `settings.rateLimits.enabled = true` (schema-as-code, survives the VPS `pb_data` rebuild); PocketBase's shipped `*:auth` rule (2 req / 3 s) then throttles. Live proof: failed-login burst 0× 429 → 13× 429. Plus the fixed failure message (T-01-09) and the closed `createRule`. Password ≥16 chars is operational / out-of-repo. | closed |
| T-01-02 | Elevation of Privilege | PocketBase superuser Admin UI on the public subdomain | high | accept (deferred) | Traefik `/_/` IP-allowlist or basic-auth middleware — **infra work, needs the VPS.** Tracked in `deploy/README.md` "Admin UI hardening (T-01-02)". Local PocketBase binds `127.0.0.1:8090` only — not currently exposed. See Accepted Risks Log. | open — accepted (deferred to infra plan) |
| T-01-03 | Information Disclosure | `pb_data/data.db` (child health data at rest) | high | mitigate | `.gitignore` `/pb_data/`; `deploy/README.md` documents backup as host-local `cp`/`rsync` only, never a third-party sync service or object store (D-20) | closed |
| T-01-04 | Tampering | PocketBase allowed-origins configuration | medium | accept (deferred) | `--origins` currently the local dev origin only; narrowing to the Cloudflare Pages production + preview-wildcard origins is deferred 01-01 Task 2. Non-blocking (medium). CORS is a browser control, not the access boundary. | open — below `high` threshold (non-blocking); deferred |
| T-01-05 | Information Disclosure | Vite client bundle | medium | mitigate | Only `VITE_PB_URL` carries the client-visible prefix (`src/platform/env.ts` is the sole `import.meta.env` read); no `.env*` file tracked; bundle grep found no credential shapes | closed |
| T-01-06 | Denial of Service | Podman resource use on the smallest Hetzner tier alongside Foundry VTT | low | accept | `deploy/README.md` "Resource contention with Foundry VTT (T-01-06)" — documented operational watch item (PocketBase is a single Go binary + embedded SQLite, minimal idle footprint; the reason it was chosen over Appwrite's multi-container stack, D-01) | closed |
| T-01-07 | Spoofing | TLS certificate for the PocketBase subdomain | medium | accept (deferred) | Let's Encrypt via the existing Traefik resolver — needs the VPS. Deferred checklist items 1–2 in `deploy/README.md`. Non-blocking (medium). | open — below `high` threshold (non-blocking); deferred |
| T-01-08 | Information Disclosure | `src/routes/Login.tsx` error handling | high | mitigate | `classifyError` reads only `err.status`; renders a fixed copy-contract string; repo-wide zero `console.*` / `JSON.stringify` / `err.message` in non-test `src/` | closed |
| T-01-09 | Spoofing | login failure messaging | medium | mitigate | One `wrong` message for wrong-email and wrong-password alike; only `offline` and `rateLimited` (429) operational cases distinguished — no account-existence oracle | closed |
| T-01-10 | Repudiation | sign-out on a lost / borrowed device | medium | mitigate | `src/api/auth.ts` `clearSession()` / `logout()` clear the local token immediately (no network call, D-09); `docs/pocketbase-runbook.md` names the password reset as the lost-phone procedure (invalidates every token) | closed |
| T-01-11 | Elevation of Privilege | the client-side route gate | medium | mitigate | `src/App.tsx` `RequireSession` gates rendering only; real authz is the server-side collection rules, verified live | closed |
| T-01-12 | Elevation of Privilege | account-creation surface | high | mitigate | No signup / self-registration path in `src/` (source-grep acceptance criterion); the single account is created once via the Admin UI. Now also hardened server-side — `users.createRule = NULL` (T-01-CR01-E) | closed |
| T-01-13 | Tampering | collection API rules on `children`/`parents`/`year_configs` | high | mitigate | Every collection migration assigns all five rules explicitly; `src/guards/migrationRules.test.ts` fails the build on any unset key | closed |
| T-01-14 | Information Disclosure | error surfaces on the Children screen | high | mitigate | Fixed `LOAD_FAILED` / `SAVE_FAILED` constants; no error object reaches the DOM or console; `src/guards/noThirdPartyAssets.test.ts` green (no egress channel) | closed |
| T-01-15 | Tampering | retried create producing a duplicate child | medium | mitigate | Client-generated 15-char record id before the call → backend uniqueness is the idempotency check; `isDuplicateId` (`validation_not_unique`) → `getOne(id)` | closed |
| T-01-16 | Denial of Service | unbounded list query | low | accept | Explicit `PAGE_LIMIT = 500` in `src/api/children.ts`; `getList(1, 10, …)` in `config.ts`; no reliance on an SDK default. Only principal is the household. | closed |
| T-01-17 | Tampering | date column carrying a time component | medium | mitigate | `src/schemas/date.ts` `ymd` regex + round-trip on write; `src/api/map.ts` `nullableYmd()` strips the datetime suffix on read (D-11) | closed |
| T-01-18 | Information Disclosure | permanent loss of a child's record via hard delete | medium | mitigate | `children.deleteRule = NULL` (server refuses); `src/api/children.ts` has no delete call — now enforced by the standing guard `src/guards/childrenApiSurface.test.ts` | closed |
| T-01-LOCK-E | Elevation of Privilege | `users` update/delete/manage rules | medium | mitigate | `1756400600` sets `updateRule`/`deleteRule`/`manageRule = null`, `viewRule = 'id = @request.auth.id'`; superuser bypass keeps the D-08 runbook path intact | closed |
| T-01-OAUTH-S | Spoofing | `users.oauth2` providers | medium | mitigate | `1756400600` disables oauth2 (guarded on object shape); live `users.options.oauth2.enabled = false`, `providers: []` | closed |
| T-01-SESS-S | Spoofing | client session lifetime vs server token validity | medium | mitigate | `src/lib/queryClient.ts` `QueryCache.onError` → `clearSession()` + null the session query on any 401; `shouldRetryQuery` never retries a 401; `useSession.ts` has no `staleTime` pin (re-probes on mount + focus) | closed |
| T-01-REG-R | Repudiation | migration source drift re-opening registration | medium | mitigate | `src/guards/migrationRules.test.ts` anti-reopen assertion fails the suite if a later migration hands `createRule` a permissive value | closed |
| T-01-SC | Tampering | npm installs | high | accept | `01-RESEARCH.md` "Package Legitimacy Audit" completed 2026-08-28; CR-01 + rate-limit quick tasks added **zero** dependencies (`git diff package.json package-lock.json` empty). See audit warning 2 — the RESEARCH table is stale vs the current lockfile and should be re-run on a future dependency change. | closed |

*Status: open · closed · open — accepted (deferred) · open — below `high` threshold (non-blocking)*
*Only open threats at or above `high` count toward `threats_open`. T-01-02 (high) is dispositioned `accept (deferred)` with an entry in the Accepted Risks Log, so it does not count.*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| AR-01-01 | T-01-02 (high) | Admin UI `/_/` Traefik restriction is infrastructure config that cannot exist until the Hetzner VPS + Traefik are provisioned. The local PocketBase binds `127.0.0.1:8090` only and is not internet-exposed. The follow-up infra plan **must** implement the `/_/` IP-allowlist / basic-auth middleware and re-run `/gsd-secure-phase 01`. | User (session 2026-08-29) | 2026-08-29 |
| AR-01-02 | T-01-04 (medium) | `--origins` narrowing to the Cloudflare Pages origins is deferred 01-01 Task 2 — the Pages project does not exist yet. Non-blocking; CORS is not the access boundary. Owned by the follow-up infra plan. | User (session 2026-08-29) | 2026-08-29 |
| AR-01-03 | T-01-07 (medium) | Let's Encrypt certificate for the PocketBase subdomain via the existing Traefik resolver — needs the VPS. Non-blocking. Owned by the follow-up infra plan. | User (session 2026-08-29) | 2026-08-29 |

*These accepted risks are scoped to the deferred infrastructure work and must be
re-evaluated when the follow-up VPS + Cloudflare Pages plan runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-08-29 | 26 | 21 | 1 blocking (T-01-01) + 1 non-blocking (T-01-06) + 3 accepted-deferred | gsd-security-auditor (opus) |
| 2026-08-29 | 26 | 23 | 0 | orchestrator — verified T-01-01 live (failed-login burst → 13× HTTP 429 after `pb_migrations/1756400800`), T-01-06 doc entry present in `deploy/README.md`, T-01-18 standing guard added |

### Audit warnings (tracked, non-blocking)

1. **T-01-SC lockfile drift** — `01-RESEARCH.md`'s 9-package audit table is stale vs the current lockfile (12 installed direct deps not listed, incl. the runtime dep `@tanstack/react-query`; 2 audited deps not installed). Re-run the legitimacy gate on the current `package-lock.json` at the next dependency change.
2. **Anti-reopen guard narrow bypass** — `migrationRules.test.ts` exempts any users-touching migration that sets `createRule = null` *anywhere*, and `1756400700_pin_auth_collection.js` (rule-string only, no `findCollectionByNameOrId('users')`) is outside the users scan. Functional at ASVS L1; hardening opportunity.
3. **`.gitignore` has no blanket `.env*` rule** — `.env.local` / `.env.seed` / `*.local` covered; a plain `.env` would be trackable. No `.env*` file exists on disk or in the index. Adding `.env*` with a `!.env.example` negation would make T-01-05 structural rather than incidental.

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-08-29

**Carry-forward:** the follow-up infra plan (Hetzner VPS + Traefik + Cloudflare
Pages) owns AR-01-01 / AR-01-02 / AR-01-03 and must re-run `/gsd-secure-phase 01`
once those controls exist.
