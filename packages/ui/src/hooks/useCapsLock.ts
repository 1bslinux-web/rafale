// useCapsLock.ts — tracks whether Caps Lock is currently active from keyboard/pointer events.
import { useEffect, useState } from 'react';

export function useCapsLock(): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const sync = (e: KeyboardEvent | MouseEvent) => {
      if (typeof e.getModifierState === 'function') {
        const next = e.getModifierState('CapsLock');
        setActive((prev) => (prev === next ? prev : next));
      }
    };
    window.addEventListener('keydown', sync, true);
    window.addEventListener('keyup', sync, true);
    window.addEventListener('mousedown', sync, true);
    return () => {
      window.removeEventListener('keydown', sync, true);
      window.removeEventListener('keyup', sync, true);
      window.removeEventListener('mousedown', sync, true);
    };
  }, []);

  return active;
}
