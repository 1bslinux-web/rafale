// useSmartTypingInput.ts — turns a physical keyboard event into a KeyInput on the selected
// logical layout and runs the dead key state machine. Characters the layout cannot produce
// fall back to the native event.key; Backspace, Enter, Space and Escape are handled specially.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DeadKeyMachine } from '@rafale/core';
import type { KeyInput, LogicalLayout } from '@rafale/core';

export interface KeyEventLike {
  key: string;
  code: string;
  shiftKey?: boolean;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  getModifierState?: (key: 'AltGraph') => boolean;
}

export interface UseSmartTypingInputOptions {
  layout: LogicalLayout;
  onKey: (input: KeyInput) => void;
}

export interface SmartTypingInput {
  /** True when the event was handled (the caller should preventDefault). */
  handleKeyDown(e: KeyEventLike): boolean;
  pendingDead: string | null;
  reset(): void;
}

export function useSmartTypingInput({ layout, onKey }: UseSmartTypingInputOptions): SmartTypingInput {
  const machine = useMemo(() => new DeadKeyMachine(layout), [layout]);
  const onKeyRef = useRef(onKey);
  onKeyRef.current = onKey;
  const [pendingDead, setPendingDead] = useState<string | null>(null);

  useEffect(() => {
    machine.reset();
    setPendingDead(null);
  }, [machine]);

  const clearPending = useCallback(() => {
    machine.reset();
    setPendingDead(null);
  }, [machine]);

  const emitChar = useCallback((char: string) => {
    if (char === ' ') {
      onKeyRef.current({ kind: 'space', char });
    } else if (char === '\n' || char === '\r') {
      onKeyRef.current({ kind: 'enter', char: '\n' });
    } else {
      onKeyRef.current({ kind: 'char', char });
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyEventLike): boolean => {
      const altGr =
        e.getModifierState?.('AltGraph') === true || (e.altKey === true && e.ctrlKey !== true) || (e.ctrlKey === true && e.altKey === true);
      // Ctrl/Meta/Alt shortcuts (AltGr excluded) are left to the app.
      if ((e.ctrlKey === true || e.metaKey === true || e.altKey === true) && !altGr) return false;

      if (e.key === 'Escape') {
        if (machine.pending !== null) {
          clearPending();
          return true;
        }
        return false;
      }

      if (e.key === 'Backspace') {
        if (machine.pending !== null) {
          clearPending();
          return true;
        }
        onKeyRef.current({ kind: 'backspace' });
        return true;
      }

      if (e.key === 'Enter') {
        clearPending();
        onKeyRef.current({ kind: 'enter', char: '\n' });
        return true;
      }

      if (e.key === ' ' || e.code === 'Space') {
        // A pending dead key composes with the space bar (e.g. '^' + ' ' → '^'); the space
        // key goes through the same state machine as any other layout key.
        if (machine.pending !== null) {
          const resolved = machine.handle({ code: 'Space', shift: e.shiftKey === true, altGr });
          if (resolved.type === 'char') {
            setPendingDead(null);
            emitChar(resolved.char);
            return true;
          }
        }
        clearPending();
        onKeyRef.current({ kind: 'space', char: ' ' });
        return true;
      }

      const resolved = machine.handle({
        code: e.code,
        shift: e.shiftKey === true,
        altGr,
      });

      if (resolved.type === 'dead') {
        setPendingDead(resolved.dead);
        return true;
      }
      if (resolved.type === 'char') {
        setPendingDead(null);
        emitChar(resolved.char);
        return true;
      }

      // The layout produces nothing on this physical code: fall back to the native character.
      if (typeof e.key === 'string' && e.key.length === 1) {
        clearPending();
        emitChar(e.key);
        return true;
      }
      return false;
    },
    [machine, clearPending, emitChar],
  );

  const reset = useCallback(() => {
    clearPending();
  }, [clearPending]);

  return { handleKeyDown, pendingDead, reset };
}
