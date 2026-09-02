import type { KeyboardEvent } from 'react';

import type { Child } from '../hooks/useChildren';
import styles from './ChildChips.module.css';

export interface ChildChipsProps {
  /** The chips to render — the caller passes active children only (D-08). */
  children: Child[];
  /** Selected child id, or null when nothing is chosen yet. */
  value: string | null;
  onChange: (childId: string) => void;
  disabled?: boolean;
}

/**
 * Child selector — a wrapping row of chips inside a `role="radiogroup"` (D-08).
 * Selected chip: accent fill, white label. Unselected: surface bg, 1px border.
 * Arrow keys move the selection within the group.
 */
export function ChildChips({ children, value, onChange, disabled }: ChildChipsProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    if (children.length === 0) return;

    const currentIndex = children.findIndex((c) => c.id === value);
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const delta = forward ? 1 : -1;
    const base = currentIndex === -1 ? (forward ? -1 : 0) : currentIndex;
    const nextIndex = (base + delta + children.length) % children.length;
    onChange(children[nextIndex].id);
  }

  return (
    <div
      className={styles.group}
      role="radiogroup"
      aria-label="Child"
      onKeyDown={handleKeyDown}
    >
      {children.map((child) => {
        const selected = child.id === value;
        return (
          <button
            key={child.id}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (value === null && children[0]?.id === child.id) ? 0 : -1}
            className={[styles.chip, selected ? styles.selected : '']
              .filter(Boolean)
              .join(' ')}
            disabled={disabled}
            onClick={() => onChange(child.id)}
          >
            <span className={styles.label}>{child.name}</span>
          </button>
        );
      })}
    </div>
  );
}
