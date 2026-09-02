# Phase 2 — API Coverage Declaration

No external API integration: this phase extends the project's own self-hosted PocketBase
through the `src/api/` seam established in Phase 1 (D-04), adding one `entries` collection
and one `src/api/entries.ts` module. No new third-party API, SDK, or service enters the
data path.

**Why the detector fired.** `api-coverage.cjs --json` returned
`{"detected":true,"signals":[{"verb":"(surface)","noun":"sdk", ...}]}` on the phrase
"the only place the PocketBase SDK is touched for entries (D-04 from Phase 1)" in
`02-CONTEXT.md`. That sentence describes the *existing* Phase 1 seam, not a new integration.

**Facts supporting the declaration:**

- `package.json` gains no dependency this phase. `02-RESEARCH.md` §"Standard Stack" —
  "**Installation:** none." The one candidate considered (`date-fns`) is explicitly NOT added.
- `02-RESEARCH.md` §"Package Legitimacy Audit" — zero packages installed, zero `[SUS]`,
  zero `[SLOP]`.
- The `pocketbase` SDK (already at `package.json` `^0.28.0` since Phase 1) is imported in
  exactly one file, `src/api/client.ts`, enforced by the `no-restricted-imports` rule in
  `eslint.config.js`. Phase 2 adds no new import site.
- PocketBase itself is self-hosted on the household's own hardware (PROJECT.md D-01, changed
  2026-08-28 from Appwrite Cloud). There is no vendor whose capability surface could be
  under-integrated — the "API" is the project's own database, whose full surface for this
  phase is the five collection rules the migration assigns explicitly.
- `src/guards/noThirdPartyAssets.test.ts` fails the build on any external asset URL, and it
  must stay green through this phase (GDPR Art. 9 — see `<threat_model>` T-02-07 in
  `02-01-PLAN.md`).

**Seal-time gate:** `api-coverage.verify-pre` accepts this reasoned declaration in place of a
capability matrix.
