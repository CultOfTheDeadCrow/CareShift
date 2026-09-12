# Phase 3 — API Coverage Declaration

**Decision:** No external API integration.

No external API integration: this phase adds a client-side quota-derivation engine and UI
(Overview grid, Settings sections, over-limit dialog) reading/writing the existing PocketBase
`entries`/`children`/`parents`/`year_configs` collections already integrated in Phases 1-2; no new
external API, SDK, or service is introduced.

## Evidence

| Check | Result |
|-------|--------|
| New npm dependency added this phase | none — `03-RESEARCH.md` §Standard Stack: "This phase installs no new packages." |
| New PocketBase collection or migration | none — `year_configs` (`pb_migrations/1756400300`) and `parents` (`pb_migrations/1756400200`) already exist with authenticated create/update rules |
| New SDK / third-party client | none — every SDK call stays inside the existing `src/api/*` seam (`eslint no-restricted-imports` on `pocketbase`) |
| New network egress | none — `noThirdPartyAssets` guard stays green; PROJECT.md D-20 (no third-party egress for GDPR Art. 9 data) unchanged |
| Existing integration surface extended | `src/api/config.ts` gains `listYearConfigs`, `upsertYearConfig`, `renameParent` against collections integrated in Phase 1 |

The seal-time API-coverage gate accepts this declaration in place of a capability coverage matrix.

*Declared by gsd-planner, 2026-09-12.*
