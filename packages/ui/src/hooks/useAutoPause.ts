// useAutoPause.ts — pauses the training session for outside reasons: while a modal or
// drawer is open (blocked), when the window loses focus (blur) and when the tab is hidden.
import { useEffect, useRef } from 'react';

export interface UseAutoPauseOptions {
  /** True while the session is really active. No listeners are attached otherwise. */
  active: boolean;
  /** True while a modal, drawer or picker is open → pauses an active session. */
  blocked?: boolean;
  onPause: () => void;
}

export function useAutoPause({ active, blocked = false, onPause }: UseAutoPauseOptions): void {
  const pauseRef = useRef(onPause);
  pauseRef.current = onPause;

  // Modal or drawer: pause on the false→true edge (do not resume by itself on true→false).
  const wasBlockedRef = useRef(false);
  useEffect(() => {
    if (!active) {
      wasBlockedRef.current = false;
      return;
    }
    if (blocked && !wasBlockedRef.current) pauseRef.current();
    wasBlockedRef.current = blocked;
  }, [active, blocked]);

  // Pencere blur + sekme gizleme.
  useEffect(() => {
    if (!active) return;
    const onBlur = () => pauseRef.current();
    const onVisibility = () => {
      if (document.hidden) pauseRef.current();
    };
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);
}
