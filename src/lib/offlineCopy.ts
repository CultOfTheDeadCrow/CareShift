// The single definition site for the offline mutation-gate helper line
// (PWA-03 / D-01). Every screen that disables a control while offline must
// import and render this constant rather than writing its own variant of
// the sentence — src/guards/offlineMutationGate.test.ts source-scans the
// whole tree to prove no other file contains it.
export const OFFLINE_GATE_COPY = "You're offline — connect to make changes." as const;
