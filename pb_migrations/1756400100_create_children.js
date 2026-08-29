/// <reference path="../pb_data/types.d.ts" />

// Creates the `children` collection (D-03: schema as migrations, not clickops).
//
// Columns:
//   - name        required text, bounded at 100 characters. The same 100 bound
//                 is declared in src/schemas/child.ts so client and server
//                 agree (CHILD-01). 100 is the list-row truncation budget the
//                 UI-SPEC long-name row implies.
//   - birth_date  optional. Holds a "YYYY-MM-DD" string. PocketBase's `date`
//                 field stores a full ISO datetime internally, so the app-level
//                 zod schema (src/schemas/child.ts) is what enforces the
//                 date-only shape in both directions (D-11, D-18).
//   - archived_at optional. "YYYY-MM-DD" string, null while active — the soft
//                 archive marker (D-16). No hard delete ever.
//   - created / updated  server-maintained autodate fields (D-13), surfaced as
//                 createdAt / updatedAt on the app DTO.
//
// Rules: there is exactly one household account, so any authenticated session
// is the household. list/view/create/update are all the authenticated-user
// expression quoted in 01-RESEARCH.md Pattern 3. delete is set to null
// (superuser-only) explicitly — children are archived, never deleted, and
// expressing that as a withheld grant makes the server refuse a hard delete
// rather than the client merely declining to ask (D-16, T-01-18). No rule is
// left unset; src/guards/migrationRules.test.ts fails the build if one is.
migrate(
  (app) => {
    const collection = new Collection({
      type: 'base',
      name: 'children',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: null,
      fields: [
        { type: 'text', name: 'name', required: true, min: 1, max: 100 },
        { type: 'date', name: 'birth_date', required: false },
        { type: 'date', name: 'archived_at', required: false },
        { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('children');
    app.delete(collection);
  },
);
