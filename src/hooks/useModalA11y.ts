// Shared a11y machinery for a portal-rendered modal-like overlay (WR-03,
// 04-REVIEW.md). Previously this Escape/Tab focus trap, first-focusable
// auto-focus, body-scroll lock, and opener-focus restore were copy-pasted
// verbatim between Dialog.tsx and StatusSheet.tsx (down to the same
// `FOCUSABLE` selector constant) despite StatusSheet's own doc comment
// claiming it "reuses every bit of Dialog.tsx's a11y machinery" — this hook
// makes that claim literally true, so a future fix (e.g. a browser focus-trap
// quirk) has exactly one call site to update.
import { useCallback, useEffect } from 'react';
import type { KeyboardEvent, RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export interface ModalA11y {
  /** Attach to the panel's `onKeyDown` — traps Tab inside the panel and
   *  routes Escape to `onDismiss`. */
  handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * @param open Whether the overlay is currently open — the focus/scroll-lock
 *   effect only runs while `true`.
 * @param panelRef Ref to the overlay's focus-trapped panel element.
 * @param onDismiss Called on Escape (e.g. the Dialog's cancel handler or the
 *   sheet's close handler) — never affects a Tab keypress.
 */
export function useModalA11y(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
): ModalA11y {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onDismiss();
        return;
      }
      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;

      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onDismiss, panelRef],
  );

  useEffect(() => {
    if (!open) return;

    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE);
    firstFocusable?.focus();

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [open, panelRef]);

  return { handleKeyDown };
}
