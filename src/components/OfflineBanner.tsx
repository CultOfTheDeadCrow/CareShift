// App-wide sticky offline/staleness banner (D-01/D-02/D-03). Self-contained —
// no props, no wrapping conditional at the call site — the same "no
// prop-drilling for cross-cutting state" pattern BottomNav already uses.
// Mounted once in App.tsx, inside RequireSession, above `.content`.
//
// The `data-role="app-banner"` attribute is a print-only hook: 04-04's Year
// Summary screen (`src/routes/YearSummary.module.css`) hides every element
// carrying it under `@media print`, so a printed/PDF'd summary shows only the
// title and the per-child sections, never this app-shell chrome.
import { useState } from 'react';

import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { useYearConfigs } from '../hooks/useYearConfigs';
import { formatExactTime, formatRelativeTime, nowMs } from '../lib/relativeTime';
import { OfflineIcon } from './icons';
import styles from './OfflineBanner.module.css';

const NOTHING_SYNCED_YET = "You're offline — nothing synced yet.";

export function OfflineBanner() {
  const online = useOnlineStatus();
  const entries = useEntries();
  const children = useChildren();
  const parents = useParents();
  const yearConfigs = useYearConfigs();
  const [expanded, setExpanded] = useState(false);

  // D-03: a pure function of connectivity — no transition state, no timers,
  // no "back online" element. Renders null the instant `online` flips true.
  if (online) return null;

  // The OLDEST (minimum) dataUpdatedAt across the four queries — the
  // conservative, honest reading of "last synced" (RESEARCH Open Question 2).
  const lastSynced = Math.min(
    entries.dataUpdatedAt,
    children.dataUpdatedAt,
    parents.dataUpdatedAt,
    yearConfigs.dataUpdatedAt,
  );

  if (lastSynced === 0) {
    return (
      <div className={styles.banner} data-role="app-banner" role="status" aria-live="polite">
        <div className={styles.row}>
          <OfflineIcon width={16} height={16} />
          <p className={styles.primary}>{NOTHING_SYNCED_YET}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.banner} data-role="app-banner" role="status" aria-live="polite">
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className={styles.row}>
          <OfflineIcon width={16} height={16} />
          <span className={styles.primary}>
            You&apos;re offline — last synced {formatRelativeTime(lastSynced, nowMs())}.
          </span>
        </span>
        {expanded ? (
          <span className={styles.exact}>Synced {formatExactTime(lastSynced)}</span>
        ) : null}
      </button>
    </div>
  );
}
