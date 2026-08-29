/// <reference path="../pb_data/types.d.ts" />

// Seeds exactly two `parents` rows with stable, explicitly-supplied 15-character
// record IDs (D-15). Phase 2's `entries` will reference these IDs and Phase 3's
// grid renders one column per row, so the IDs must not change. The display
// names are placeholders the developer can edit later (via the Admin UI, or a
// Phase 3 settings screen) — only the IDs are load-bearing.
const PARENTS = [
  { id: 'parent000000001', display_name: 'Parent 1' },
  { id: 'parent000000002', display_name: 'Parent 2' },
];

migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('parents');
    for (const p of PARENTS) {
      const record = new Record(collection);
      record.set('id', p.id);
      record.set('display_name', p.display_name);
      app.save(record);
    }
  },
  (app) => {
    for (const p of PARENTS) {
      try {
        const record = app.findRecordById('parents', p.id);
        app.delete(record);
      } catch {
        // already gone — nothing to undo
      }
    }
  },
);
