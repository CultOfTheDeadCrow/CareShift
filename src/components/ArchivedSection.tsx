import { useId, useState } from 'react';

import type { Child } from '../hooks/useChildren';
import { bornLine } from '../lib/childDisplay';
import { OFFLINE_GATE_COPY } from '../lib/offlineCopy';
import { ChevronRight } from './icons';
import { ListRow } from './ListRow';
import styles from './ArchivedSection.module.css';

export interface ArchivedSectionProps {
  archived: Child[];
  onRestore: (id: string) => void;
  /** Id of the child whose restore is in flight, if any. */
  restoringId: string | null;
  /** The last restore attempt failed. */
  restoreFailed: boolean;
  /** The offline mutation gate (PWA-03, CR-01) — Restore fires a real mutation,
   *  so it must disable itself and show `OFFLINE_GATE_COPY` while offline, the
   *  same as every other gated control (see `Children.tsx`'s archive dialog). */
  online: boolean;
}

const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

/**
 * Collapsible "Archived (n)" section, collapsed by default. The parent decides
 * whether to render it at all — it stays hidden until the household has
 * archived someone, then remains visible even at zero (UI-SPEC).
 */
export function ArchivedSection({
  archived,
  onRestore,
  restoringId,
  restoreFailed,
  online,
}: ArchivedSectionProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <section className={styles.section}>
      <button
        type="button"
        className={styles.header}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.headerLabel}>Archived ({archived.length})</span>
        <ChevronRight
          className={[styles.chevron, open ? styles.chevronOpen : ''].filter(Boolean).join(' ')}
        />
      </button>

      {open ? (
        <div id={panelId} className={styles.panel}>
          {archived.length === 0 ? (
            <p className={styles.empty}>No archived children.</p>
          ) : (
            <ul className={styles.list}>
              {archived.map((child) => (
                <li key={child.id}>
                  <ListRow
                    muted
                    primary={child.name}
                    secondary={bornLine(child.birthDate) ?? undefined}
                    trailing={
                      <button
                        type="button"
                        className={styles.restore}
                        disabled={restoringId === child.id || !online}
                        onClick={() => onRestore(child.id)}
                      >
                        {restoringId === child.id ? 'Restoring…' : 'Restore'}
                      </button>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          {!online ? (
            <p className={styles.offlineNotice} role="status" aria-live="polite">
              {OFFLINE_GATE_COPY}
            </p>
          ) : restoreFailed ? (
            <p className={styles.saveError} role="status" aria-live="polite">
              {SAVE_FAILED}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
