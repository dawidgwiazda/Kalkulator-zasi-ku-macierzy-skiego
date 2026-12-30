import { RefObject, useEffect, useId, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

// LIFO stack of open modal/drawer IDs so Escape always closes only the topmost layer
const openDialogStack: string[] = [];
let bodyLockCount = 0;
let savedBodyOverflow = '';

function acquireBodyScrollLock() {
  if (typeof document === 'undefined') return;
  if (bodyLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  bodyLockCount += 1;
}

function releaseBodyScrollLock() {
  if (typeof document === 'undefined') return;
  bodyLockCount = Math.max(0, bodyLockCount - 1);
  if (bodyLockCount === 0) {
    document.body.style.overflow = savedBodyOverflow;
  }
}

interface UseDialogFocusTrapOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  lockScroll?: boolean;
}

/**
 * WCAG 2.2 AA dialog helper:
 * - Traps Tab / Shift+Tab inside the dialog container
 * - Closes only the topmost open dialog on Escape (LIFO stack)
 * - Safely reference-counts document.body scroll locking across nested dialogs
 * - Restores focus to the triggering element on close
 */
export function useDialogFocusTrap({
  open,
  containerRef,
  initialFocusRef,
  onClose,
  lockScroll = true,
}: UseDialogFocusTrapOptions): void {
  const dialogId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    openDialogStack.push(dialogId);
    if (lockScroll) {
      acquireBodyScrollLock();
    }

    const focusTimer = window.setTimeout(() => {
      if (initialFocusRef?.current) {
        initialFocusRef.current.focus();
      } else {
        const container = containerRef.current;
        const firstFocusable = container?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
        firstFocusable?.focus();
      }
    }, 15);

    const handleKeyDown = (event: KeyboardEvent) => {
      // Only handle keyboard navigation for the topmost active dialog
      if (openDialogStack[openDialogStack.length - 1] !== dialogId) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const container = containerRef.current;
        if (!container) return;

        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        const active = document.activeElement as HTMLElement | null;

        if (event.shiftKey) {
          if (!active || active === first || !container.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !container.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
      const stackIdx = openDialogStack.lastIndexOf(dialogId);
      if (stackIdx !== -1) {
        openDialogStack.splice(stackIdx, 1);
      }
      if (lockScroll) {
        releaseBodyScrollLock();
      }
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [open, dialogId, containerRef, initialFocusRef, lockScroll]);
}

/**
 * Lekka warstwa popovera (np. kalendarz w portalu) współdzieląca stos LIFO `openDialogStack`.
 * - Gwarantuje, że naciśnięcie Escape zamyka najpierw popover (np. MonthPicker), a nie szufladę SideDrawer.
 * - Tymczasowo wstrzymuje pułapkę Tab szuflady pod spodem, pozwalając nawigować po portalu.
 * - Nie blokuje scrolla body i nie kradnie fokusu podczas otwierania.
 */
export function usePopoverLayer(open: boolean, onClose: () => void): void {
  const layerId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    openDialogStack.push(layerId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openDialogStack[openDialogStack.length - 1] !== layerId) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      const stackIdx = openDialogStack.lastIndexOf(layerId);
      if (stackIdx !== -1) {
        openDialogStack.splice(stackIdx, 1);
      }
    };
  }, [open, layerId]);
}

