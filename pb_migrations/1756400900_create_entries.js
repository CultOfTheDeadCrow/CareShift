/// <reference path="../pb_data/types.d.ts" />

// Creates the `entries` collection — one row per sick-day episode (LOG-01,
// DOC-01/02). Follows 1756400100_create_children.js: all five API rules are
// assigned explicitly (src/guards/migrationRules.test.ts fails the build
// otherwise). Unlike `children`, deleteRule is GRANTED to the authenticated-user
// expression — episodes are hard-deleted from the app (LOG-07, D-01/D-22).
//
// Column shapes (Task 1 decision: Option A):
//   child / parent      relation, maxSelect 1, minSelect 1, required,
//                       cascadeDelete FALSE. Children are soft-archived and
//                       parents are never deleted, so a cascade would never
//                       fire anyway; FALSE makes that explicit and stops a
//                       future hard delete taking sick-day history with it
//                       (T-02-03).
//   start_date/end_date PocketBase `date` type — same as children.birth_date.
//                       `date` stores a full ISO datetime internally, so the
//                       app-level zod schema (src/schemas/entry.ts) is what
//                       enforces the "YYYY-MM-DD" shape and src/api/map.ts
//                       nullableYmd strips the datetime suffix on read.
//   note_status         text (max 20). Enum (not_needed|pending|received)
//                       enforced in src/schemas/entry.ts ONLY — no column
//                       `pattern`, no `select` field — so adding a 4th state
//                       later is a one-line schema edit, not a migration (D-03).
//   submission_status   text (max 20). Enum
//                       (not_submitted|submitted|reimbursed), same rule.
//   comment             optional text (max 2000).
//   created / updated   autodate (D-13).
migrate(
  (app) => {
    const children = app.findCollectionByNameOrId('children');
    const parents = app.findCollectionByNameOrId('parents');

    const collection = new Collection({
      type: 'base',
      name: 'entries',
      listRule: '@request.auth.id != ""',
      viewRule: '@request.auth.id != ""',
      createRule: '@request.auth.id != ""',
      updateRule: '@request.auth.id != ""',
      deleteRule: '@request.auth.id != ""', // GRANTED (contrast children: null)
      fields: [
        {
          type: 'relation',
          name: 'child',
          required: true,
          collectionId: children.id,
          cascadeDelete: false,
          maxSelect: 1,
          minSelect: 1,
        },
        {
          type: 'relation',
          name: 'parent',
          required: true,
          collectionId: parents.id,
          cascadeDelete: false,
          maxSelect: 1,
          minSelect: 1,
        },
        { type: 'date', name: 'start_date', required: true },
        { type: 'date', name: 'end_date', required: true },
        { type: 'text', name: 'note_status', required: true, max: 20 },
        { type: 'text', name: 'submission_status', required: true, max: 20 },
        { type: 'text', name: 'comment', required: false, max: 2000 },
        { type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
        { type: 'autodate', name: 'updated', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX `idx_entries_child_start` ON `entries` (`child`, `start_date`)',
        'CREATE INDEX `idx_entries_start` ON `entries` (`start_date`)',
      ],
    });
    app.save(collection);
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('entries');
    app.delete(collection);
  },
);
