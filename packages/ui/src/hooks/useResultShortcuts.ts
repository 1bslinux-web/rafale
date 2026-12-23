// useResultShortcuts.ts — result screen shortcuts: Enter = next lesson / new test (otherwise retry),
// R = retry, Esc = close (defaults to retry). Ignored in form fields and while a modal is open.
// None of them (nor Space on the focused button) answers until typing has stopped (keyGrace.ts).
import { useEffect, useRef } from 'react';
import { createKeyGrace, isResultKey } from './keyGrace';

export interface ResultShortcutOptions {
  onRetry: () => void;
  onNext?: (() => void) | null;
  onClose?: () => void;
}

const FORM_SELECTOR = 'input, textarea, select, [contenteditable="true"]';
const NATIVE_ACTIVATION_SELECTOR = 'button, a, input, select, textarea, [role="button"], [contenteditable="true"]';

export function useResultShortcuts({ onRetry, onNext, onClose }: ResultShortcutOptions): void {
  const handlersRef = useRef({ onRetry, onNext, onClose });
  handlersRef.current = { onRetry, onNext, onClose };

  useEffect(() => {
    const grace = createKeyGrace();
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      // No shortcuts while a modal (settings or keyboard picker) is open.
      if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest(FORM_SELECTOR)) return;
      if (!grace.press() && isResultKey(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      const { onRetry: retry, onNext: next, onClose: close } = handlersRef.current;
      if (e.key === 'Enter') {
        // A focused button or link answers Enter with its own native activation.
        if (target?.closest(NATIVE_ACTIVATION_SELECTOR)) return;
        e.preventDefault();
        (next ?? retry)();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        retry();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        (close ?? retry)();
      }
    };
    // Capture phase: the shortcut works even if a focused button or the React root swallows the event.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}
