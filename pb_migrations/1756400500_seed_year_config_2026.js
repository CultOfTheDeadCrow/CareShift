/// <reference path="../pb_data/types.d.ts" />

// Seeds the single 2026 limits row (D-14). These two numbers — the per-child
// per-parent day limit and the per-parent overall cap for 2026 — exist HERE
// and nowhere else: not as literals in application code (src/guards/
// noLimitLiterals.test.ts fails the build on a bare 15 or 35 under src/), and
// not in any other migration. Phase 3 reads this row; Phase 3 also owns the
// editing UI. The 2024–2026 rule is 15 / 35; it reverts to 10 / 25 in 2027,
// which is exactly why the model is year-keyed.
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('year_configs');
    const record = new Record(collection);
    record.set('year', 2026);
    record.set('per_child_limit', 15);
    record.set('per_parent_cap', 35);
    app.save(record);
  },
  (app) => {
    try {
      const record = app.findFirstRecordByFilter('year_configs', 'year = 2026');
      app.delete(record);
    } catch {
      // already gone — nothing to undo
    }
  },
);
