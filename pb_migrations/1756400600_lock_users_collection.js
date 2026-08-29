/// <reference path="../pb_data/types.d.ts" />

// Closes self-service registration on the built-in `users` auth collection
// (CR-01, D-07: "no signup path, ever"). PocketBase ships `users` with
// `createRule = ""`, i.e. a public `POST /api/collections/users/records`
// endpoint. On GDPR Art. 9 child data that is a critical broken-access-control
// hole: anyone on the internet could register, authenticate, then read or
// tamper with every children row (and, from Phase 2, sick-day health records).
// CORS `--origins` restricts browsers only, not direct API clients.
//
// The up branch sets every self-service rule on `users` to null:
//   createRule  no registration path exists (D-07 enforcement)
//   listRule    the app never enumerates accounts
//   viewRule    a record may read only its own row
//   updateRule  credential changes are superuser-only (D-08 runbook)
//   deleteRule  the account must not be able to delete itself
//   manageRule  no delegated record management
// and disables OAuth2 (guarded against v0.40.x API-shape drift).
//
// Superusers (`_superusers` collection) bypass ALL collection API rules, so
// the D-08 manual password-reset runbook path is completely unaffected — the
// superuser edits the `users` record directly regardless of these rules.
//
// Timestamp prefix is after the ...400500 seed so this applies last.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');

    users.createRule = null;
    users.listRule = null;
    users.viewRule = 'id = @request.auth.id';
    users.updateRule = null;
    users.deleteRule = null;
    users.manageRule = null;

    // Guard against oauth2 API-shape drift across PocketBase v0.40.x: only
    // touch the flag when the object is actually present, so a field rename
    // degrades to a no-op instead of crashing the migration.
    if (users.oauth2 && typeof users.oauth2 === 'object') {
      users.oauth2.enabled = false;
    }

    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');

    // Restore the PocketBase defaults for the built-in users auth collection.
    users.createRule = '';
    users.listRule = 'id = @request.auth.id';
    users.viewRule = 'id = @request.auth.id';
    users.updateRule = 'id = @request.auth.id';
    users.deleteRule = 'id = @request.auth.id';
    users.manageRule = null;

    app.save(users);
  },
);
