import type { KeyboardEvent } from 'react';

import type { Parent } from '../hooks/useParents';
import styles from './ParentSegmented.module.css';

export interface ParentSegmentedProps {
  /** Exactly two parents (Phase 1 D-15). */
  parents: Parent[];
  /** Selected parent id, or null when nothing is chosen yet. */
  value: string | null;
  onChange: (parentId: string) => void;
  disabled?: boolean;
}

/**
 * Parent selector — a `role="radiogroup"` of two 50/50 segments (D-08). There
 * are always exactly two parents. Selected segment: accent fill, white label.
 */
export function ParentSegmented({
  parents,
  value,
  onChange,
  disabled,
}: ParentSegmentedProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(event.key) || parents.length === 0) return;
    event.preventDefault();
    const currentIndex = parents.findIndex((p) => p.id === value);
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const base = currentIndex === -1 ? (forward ? -1 : 0) : currentIndex;
    const nextIndex = (base + (forward ? 1 : -1) + parents.length) % parents.length;
    onChange(parents[nextIndex].id);
  }

  return (
    <div
      className={styles.group}
      role="radiogroup"
      aria-label="Who stayed home"
      onKeyDown={handleKeyDown}
    >
      {parents.map((parent, index) => {
        const selected = parent.id === value;
        return (
          <button
            key={parent.id}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (value === null && index === 0) ? 0 : -1}
            className={[styles.segment, selected ? styles.selected : '']
              .filter(Boolean)
              .join(' ')}
            disabled={disabled}
            onClick={() => onChange(parent.id)}
          >
            <span className={styles.label}>{parent.displayName}</span>
          </button>
        );
      })}
    </div>
  );
}
