/// <reference path="../pb_data/types.d.ts" />

// Defence in depth for CR-01: pin the three data collections' permissive rules
// to the `users` auth collection specifically, so "any authenticated record"
// narrows to "the one shared household account".
//
// The PRIMARY control is 1756400600 closing `createRule` on `users` — once no
// attacker can mint an auth record anywhere, `@request.auth.id != ""` is
// already sound. This migration just removes the ambient authority that "any
// auth collection satisfies the rule" would otherwise grant.
//
// Each collection keeps `deleteRule = null` (superuser-only), unchanged.
//
// The pin form (`@request.auth.collectionName = "users"`) is verified
// empirically against PocketBase v0.40.1 on save — see the plan's Task 1
// fallback path if the expression fails to validate.
const COLLECTIONS = ['children', 'parents', 'year_configs'];
const PINNED = '@request.auth.id != "" && @request.auth.collectionName = "users"';
const PREVIOUS = '@request.auth.id != ""';

function setRules(app, expression) {
  for (const name of COLLECTIONS) {
    const collection = app.findCollectionByNameOrId(name);
    collection.listRule = expression;
    collection.viewRule = expression;
    collection.createRule = expression;
    collection.updateRule = expression;
    app.save(collection);
  }
}

migrate(
  (app) => {
    setRules(app, PINNED);
  },
  (app) => {
    setRules(app, PREVIOUS);
  },
);
