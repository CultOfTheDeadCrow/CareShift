import { ChevronLeft, ChevronRight } from './icons';
import styles from './YearSwitcher.module.css';

export interface YearSwitcherProps {
  year: string;
  /** Descending, D-09's union rule. The component steps through this list —
   *  never an unconstrained plus/minus one — and computes its own disabled
   *  state from whether `year` is the first/last element. */
  availableYears: string[];
  onChange: (year: string) => void;
}

/**
 * The shared prev/next year control (Overview + Settings, D-09). Holds no
 * state of its own — the caller's selection stays independent between the
 * two mount points (03-UI-SPEC). Tap only, no swipe, no long-press.
 */
export function YearSwitcher({ year, availableYears, onChange }: YearSwitcherProps) {
  const index = availableYears.indexOf(year);
  // availableYears is descending (newest first) — "previous" (older) steps
  // toward the end of the list, "next" (newer) steps toward the start.
  const previousDisabled = index === -1 || index >= availableYears.length - 1;
  const nextDisabled = index <= 0;

  function goPrevious() {
    if (previousDisabled) return;
    onChange(availableYears[index + 1]);
  }

  function goNext() {
    if (nextDisabled) return;
    onChange(availableYears[index - 1]);
  }

  return (
    <div className={styles.switcher} role="group" aria-label="Selected year">
      <button
        type="button"
        className={[styles.arrow, previousDisabled ? styles.arrowDisabled : ''].join(' ')}
        aria-label="Previous year"
        aria-disabled={previousDisabled || undefined}
        disabled={previousDisabled}
        onClick={previousDisabled ? undefined : goPrevious}
      >
        <ChevronLeft className={previousDisabled ? styles.iconDisabled : styles.iconEnabled} />
      </button>
      <span className={styles.year}>{year}</span>
      <button
        type="button"
        className={[styles.arrow, nextDisabled ? styles.arrowDisabled : ''].join(' ')}
        aria-label="Next year"
        aria-disabled={nextDisabled || undefined}
        disabled={nextDisabled}
        onClick={nextDisabled ? undefined : goNext}
      >
        <ChevronRight className={nextDisabled ? styles.iconDisabled : styles.iconEnabled} />
      </button>
    </div>
  );
}
