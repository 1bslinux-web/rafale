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
  isComposing?: boolean;
  location?: number;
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
      if (e.isComposing === true || e.key === 'Process') return false;
      const hasAltGraph = e.getModifierState?.('AltGraph') === true;
      const maybeWinAltGr = e.ctrlKey === true && e.altKey === true && e.metaKey !== true;
      const altGr = hasAltGraph || maybeWinAltGr;
      // Ctrl/Meta/Alt shortcuts (AltGr excluded) are left to the app.
      if (e.metaKey === true) return false;
      if ((e.ctrlKey === true || e.altKey === true) && !altGr) return false;

      // Never trap Tab focus navigation inside typing inputs.
      if (e.key === 'Tab') return false;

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

      // On Ctrl+Alt without an explicit AltGraph flag, only consume keys that actually
      // map to something on the layout's AltGr layer so OS/app shortcuts stay free.
      if (maybeWinAltGr && !hasAltGraph) {
        const cap = layout.keys[e.code];
        const hasLayer =
          cap !== undefined && (e.shiftKey === true ? cap.shiftAltGr !== undefined : cap.altGr !== undefined);
        if (!hasLayer) return false;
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

      // Never fall back to native event.key for Ctrl+Alt combinations without AltGraph.
      if ((e.ctrlKey === true || e.altKey === true) && !hasAltGraph) return false;

      // The layout produces nothing on this physical code: fall back to the native character.
      if (typeof e.key === 'string' && [...e.key].length === 1) {
        const pending = machine.pending;
        if (pending !== null) {
          const composed = layout.deadKeys[pending]?.[e.key];
          clearPending();
          emitChar(composed ?? e.key);
          return true;
        }
        clearPending();
        emitChar(e.key);
        return true;
      }
      return false;
    },
    [layout, machine, clearPending, emitChar],
  );

  const reset = useCallback(() => {
    clearPending();
  }, [clearPending]);

  return { handleKeyDown, pendingDead, reset };
}
