// Dialog.tsx — shared modal layer: Escape, backdrop click, focus trap, focus return,
// aria-modal, and no key leaks to the shell listeners. Used by SettingsDrawer and KeyboardPicker.
import { useCallback, useEffect, useRef } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  /** Class of the dialog box (e.g. rf-kpicker). */
  className?: string;
  /** Class of the backdrop (rf-dialog-overlay plus custom). */
  overlayClassName?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Stack of currently open dialogs so Escape only closes the topmost one.
const openDialogs: symbol[] = [];

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.closest('[inert], [hidden]') !== null) return false;
    if (typeof getComputedStyle === 'function') {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    }
    return true;
  });
}

export function Dialog({
  open,
  onClose,
  ariaLabel,
  ariaLabelledBy,
  className,
  overlayClassName,
  initialFocusRef,
  children,
}: DialogProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const dialogIdRef = useRef<symbol>(Symbol('dialog'));
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Track open dialogs in a stack so nested dialogs handle Escape top-down.
  useEffect(() => {
    if (!open) return;
    const id = dialogIdRef.current;
    openDialogs.push(id);
    return () => {
      const idx = openDialogs.lastIndexOf(id);
      if (idx !== -1) openDialogs.splice(idx, 1);
    };
  }, [open]);

  // On open: move focus inside, and give it back to the trigger on close.
  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (dialog === null) return;
    const previous = document.activeElement;
    restoreRef.current = previous instanceof HTMLElement ? previous : null;
    const initial = initialFocusRef?.current ?? focusableIn(dialog)[0] ?? dialog;
    initial.focus();
    return () => {
      const target = restoreRef.current;
      restoreRef.current = null;
      if (target !== null && target.isConnected) target.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Document-level Escape (closes only the topmost open dialog).
  useEffect(() => {
    if (!open) return;
    const id = dialogIdRef.current;
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openDialogs[openDialogs.length - 1] === id) {
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', onDocKey);
    return () => document.removeEventListener('keydown', onDocKey);
  }, [open]);

  const handleOverlayClick = useCallback((e: ReactMouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onCloseRef.current();
  }, []);

  const handleKeyDown = useCallback((e: ReactKeyboardEvent<HTMLDivElement>) => {
    // Keys inside must not leak to the shell's shortcut or game listeners.
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      onCloseRef.current();
      return;
    }
    if (e.key !== 'Tab') return;
    const dialog = dialogRef.current;
    if (dialog === null) return;
    const items = focusableIn(dialog);
    if (items.length === 0) {
      e.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  if (!open) return null;

  const overlayCls = ['rf-dialog-overlay', 'rf-dialog-overlay--backdrop', overlayClassName ?? '']
    .filter((c) => c.length > 0)
    .join(' ');
  const dialogCls = ['rf-dialog', className ?? ''].filter((c) => c.length > 0).join(' ');

  return (
    <div className={overlayCls} onClick={handleOverlayClick} onKeyDown={handleKeyDown}>
      <div
        ref={dialogRef}
        className={dialogCls}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabelledBy === undefined ? ariaLabel : undefined}
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>
  );
}
