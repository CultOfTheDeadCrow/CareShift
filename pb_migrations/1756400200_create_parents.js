/// <reference path="../pb_data/types.d.ts" />

// Creates the `parents` collection (D-15). Exactly two rows ever exist, seeded
// with stable IDs by 1756400400_seed_parents.js. Phase 2's `entries` reference
// a parent by that stable ID; Phase 3's overview grid renders one column per
// parent. No add/remove UI ever; renaming the display name is a later phase.
//
// Rules mirror `children`: any authenticated session is the one household
// account (list/view/create/update), delete withheld to superuser-only (null).
// Every one of the five rule keys is assigned explicitly — no default inherited
// (T-01-13); src/guards/migrationRules.test.ts enforces that.
migrate(
  (app) => {
    const collection = new Collection({
      type: 'base',
      name: 'parents',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: null,
      fields: [
        { type: 'text', name: 'display_name', required: true, min: 1, max: 100 },
        { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('parents');
    app.delete(collection);
  },
);
