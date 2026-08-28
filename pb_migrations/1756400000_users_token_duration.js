/// <reference path="../pb_data/types.d.ts" />

// Sets an explicit 90-day authToken.duration on the built-in `users` auth
// collection (D-10). PocketBase's shipped default is not reliably documented
// (sources disagree between 7 and 14 days) and is far too short for
// "log in once per phone, stay in" (ACCT-02) — so this is set explicitly
// rather than relying on the default.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.authToken.duration = 60 * 60 * 24 * 90; // 90 days, in seconds
    app.save(users);
  },
  (app) => {
    const users = app.findCollectionByNameOrId('users');
    users.authToken.duration = 60 * 60 * 24 * 14; // revert to a conservative default
    app.save(users);
  },
);
