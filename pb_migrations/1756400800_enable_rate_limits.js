/// <reference path="../pb_data/types.d.ts" />

// Enables PocketBase's request rate limiter (T-01-01).
//
// PocketBase v0.40.1 ships `settings.rateLimits.rules` already populated with
// sensible defaults — including a `*:auth` rule at 2 requests / 3s that covers
// every `auth-with-password` endpoint — BUT the master `settings.rateLimits.enabled`
// toggle is shipped OFF. Verified empirically on 2026-08-29 against the running
// v0.40.1 instance (`GET /api/settings` as a superuser): `rateLimits.enabled`
// was `false` and a burst of 15 failed logins returned 15x HTTP 400 and 0x 429.
//
// The Phase 01 threat mitigation for T-01-01 assumed the shipped `*:auth` rule
// was active. It is not. This migration flips the toggle on so the control is
// schema-as-code: `settings` live in `pb_data`, which does NOT carry over to the
// VPS (see deploy/README.md — the local `pb_data` is a throwaway dev database and
// the VPS credentials/settings are re-created fresh), so a migration is the only
// way the setting survives the production rebuild.
//
// The up branch touches ONLY `rateLimits.enabled` — `rateLimits.rules` is left
// exactly as PocketBase ships it (`*:auth` 2/3s, `*:create` 20/5s, `/api/batch`
// 3/1s, `/api/` 300/10s). The down branch restores the shipped default (off).
//
// Property path (`settings.rateLimits.enabled`) verified against v0.40.1; the
// up branch guards against object-shape drift so a field rename degrades to a
// no-op rather than crashing the migration.
//
// Timestamp prefix is after ...400700 so this applies last.
migrate(
  (app) => {
    const settings = app.settings();

    if (settings.rateLimits && typeof settings.rateLimits === 'object') {
      settings.rateLimits.enabled = true;
    }

    app.save(settings);
  },
  (app) => {
    const settings = app.settings();

    if (settings.rateLimits && typeof settings.rateLimits === 'object') {
      settings.rateLimits.enabled = false; // restore the shipped default
    }

    app.save(settings);
  },
);
