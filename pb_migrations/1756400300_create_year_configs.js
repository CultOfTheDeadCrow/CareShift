/// <reference path="../pb_data/types.d.ts" />

// Creates the `year_configs` collection (D-14) — the per-year limits model,
// locked now because retrofitting it after sick-day data exists is a migration,
// not an edit. A single mutable limits row would silently rewrite what a
// past-year overview shows once the numbers change (the 15/35 rule reverts to
// 10/25 in 2027).
//
// Columns:
//   - year             integer, unique index. A second row for the same year
//                      is rejected by the DB.
//   - per_child_limit  integer — the per-child-per-parent day limit for that year.
//   - per_parent_cap   integer — the per-parent overall cap for that year.
//   - created / updated  autodate (D-13).
//
// The actual 2026 numbers live only in 1756400500_seed_year_config_2026.js and
// nowhere in src/ (D-14; src/guards/noLimitLiterals.test.ts enforces the src/
// side, this collection carries them in data).
//
// Rules: authenticated-user for list/view/create/update; delete withheld
// (null → superuser-only). All five assigned explicitly (T-01-13).
migrate(
  (app) => {
    const collection = new Collection({
      type: 'base',
      name: 'year_configs',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: null,
      fields: [
        { type: 'number', name: 'year', required: true, onlyInt: true },
        { type: 'number', name: 'per_child_limit', required: true, onlyInt: true },
        { type: 'number', name: 'per_parent_cap', required: true, onlyInt: true },
        { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX `idx_year_configs_year` ON `year_configs` (`year`)',
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('year_configs');
    app.delete(collection);
  },
);
