// TypingArea.tsx — live typing area: per-character colouring, a smooth caret moved with
// transforms, a short shake on errors, a dot for spaces, a focus-lost overlay and windowing.
// Event → KeyInput mapping lives in keys.ts. There is no "start" overlay (see HintBar).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { CharResult, KeyInput } from '@rafale/core';
import { keyInputFromEvent } from '../utils/keys';

export interface TypingAreaProps {
  text: string;
  results: readonly CharResult[];
  position: number;
  /** Multiplier of --fs-type-base. */
  fontScale?: number;
  paused?: boolean;
  pausedHint?: string;
  /** Focus-lost overlay text (default: "Click or press any key to continue"). */
  focusLostHint?: string;
  /** Called when the typing area loses focus to the outside (the app pauses the session). */
  onFocusLost?: () => void;
  /** Called on any key or overlay click while paused. */
  onResume?: () => void;
  ariaLabel?: string;
  /** Counter that grows with every wrong key → short shake animation. */
  wrongTick?: number;
  onKey: (input: KeyInput) => void;
  /** Custom handler resolving keys on the selected layout; replaces onKey and the default mapping. */
  onKeyEvent?: (e: ReactKeyboardEvent<HTMLDivElement>) => boolean;
  /** false: do not focus the typing area on mount (e.g. while the first-run card is open). */
  autoFocus?: boolean;
  /** External focus management (focus back after a restart). */
  containerRef?: React.RefObject<HTMLDivElement | null>;
  /** Position of the ghost (best run); null or undefined hides it. */
  ghostIndex?: number | null;
  /** 0..1: current speed, drawn as the trail behind the caret. */
  speed?: number;
}

interface CaretPos {
  x: number;
  y: number;
  height: number;
}

/** Visible window: 24 characters before the cursor, 240 after (for long lessons). */
const WIN_BEFORE = 24;
const WIN_AFTER = 240;
const BARE_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'];

function isModalOpen(): boolean {
  return document.querySelector('[role="dialog"][aria-modal="true"]') !== null;
}

export function TypingArea(props: TypingAreaProps) {
  const {
    text, results, position, fontScale = 1, paused, pausedHint, focusLostHint, onFocusLost, onResume,
    ariaLabel, wrongTick, onKey, onKeyEvent, autoFocus = true, containerRef, ghostIndex, speed = 0,
  } = props;
  const innerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const ref = containerRef ?? innerRef;
  const [focusLost, setFocusLost] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [caret, setCaret] = useState<CaretPos | null>(null);
  const [ghostCaret, setGhostCaret] = useState<CaretPos | null>(null);
  const lastWrongRef = useRef(wrongTick);

  const autoFocusRef = useRef(autoFocus);
  autoFocusRef.current = autoFocus;
  useEffect(() => {
    if (!autoFocusRef.current) return;
    ref.current?.focus();
    setFocusLost(false);
  }, [ref, text]);

  // Smooth caret: measure the active character and move the caret with a transform.
  useLayoutEffect(() => {
    const measure = () => {
      const el = activeRef.current;
      const box = ref.current;
      if (!el || !box) {
        setCaret(null);
        return;
      }
      const elRect = el.getBoundingClientRect();
      const boxRect = box.getBoundingClientRect();
      const cs = typeof getComputedStyle === 'function' ? getComputedStyle(box) : null;
      const borderLeft = cs ? Number.parseFloat(cs.borderLeftWidth) || 0 : 0;
      const borderTop = cs ? Number.parseFloat(cs.borderTopWidth) || 0 : 0;
      const next: CaretPos = {
        x: elRect.left - boxRect.left - borderLeft,
        y: elRect.top - boxRect.top - borderTop,
        height: elRect.height,
      };
      setCaret((prev) =>
        prev !== null && Math.abs(prev.x - next.x) < 0.1 && Math.abs(prev.y - next.y) < 0.1 && Math.abs(prev.height - next.height) < 0.1
          ? prev
          : next,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref, position, text, fontScale]);

  // Ghost caret: the character the best run had reached at this point in time.
  useLayoutEffect(() => {
    const box = ref.current;
    if (ghostIndex === null || ghostIndex === undefined || !box) {
      setGhostCaret(null);
      return;
    }
    const el = box.querySelector<HTMLElement>(`[data-i="${ghostIndex}"]`);
    if (!el) {
      setGhostCaret(null);
      return;
    }
    const elRect = el.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(box) : null;
    const borderLeft = cs ? Number.parseFloat(cs.borderLeftWidth) || 0 : 0;
    const borderTop = cs ? Number.parseFloat(cs.borderTopWidth) || 0 : 0;
    const next = { x: elRect.left - boxRect.left - borderLeft, y: elRect.top - boxRect.top - borderTop, height: elRect.height };
    setGhostCaret((prev) =>
      prev !== null && Math.abs(prev.x - next.x) < 0.1 && Math.abs(prev.y - next.y) < 0.1 ? prev : next,
    );
  }, [ref, ghostIndex, position, text, fontScale]);

  // 140 ms shake on a wrong key (the CSS animation is off with reduced motion).
  useEffect(() => {
    if (wrongTick === undefined || wrongTick === lastWrongRef.current) return;
    lastWrongRef.current = wrongTick;
    setShaking(true);
    const id = setTimeout(() => setShaking(false), 150);
    return () => clearTimeout(id);
  }, [wrongTick]);

  const dismissFocusLoss = () => {
    setFocusLost(false);
    ref.current?.focus();
    if (paused) onResume?.();
  };

  // While focus is lost, the first meaningful key removes the overlay; nothing is typed.
  useEffect(() => {
    if (!focusLost) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (isModalOpen() || BARE_KEYS.includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      setFocusLost(false);
      ref.current?.focus();
      if (paused) onResume?.();
    };
    window.addEventListener('keydown', onWindowKey, true);
    return () => window.removeEventListener('keydown', onWindowKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusLost, paused, onResume, ref]);

  const handleKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (focusLost) {
      e.preventDefault();
      e.stopPropagation();
      dismissFocusLoss();
      return;
    }
    // While paused, the first meaningful key resumes the session; that key is not typed.
    if (paused && onResume) {
      if (!BARE_KEYS.includes(e.key)) {
        e.preventDefault();
        onResume();
      }
      return;
    }
    if (onKeyEvent) {
      if (onKeyEvent(e)) e.preventDefault();
      return;
    }
    const input = keyInputFromEvent(e);
    if (!input) return;
    e.preventDefault(); // no page scroll (space), caret moves and so on
    onKey(input);
  };

  const handleBlur = (e: FocusEvent<HTMLDivElement>) => {
    const next = e.relatedTarget as Node | null;
    if (next !== null && e.currentTarget.contains(next)) return;
    setFocusLost(true);
    onFocusLost?.();
  };

  const start = Math.max(0, Math.min(position, ghostIndex ?? position) - WIN_BEFORE);
  const end = Math.min(text.length, position + WIN_AFTER);
  const chars = [];
  for (let i = start; i < end; i++) {
    const status = results[i] ?? 'pending';
    const ch = text[i];
    const cls = ['rf-char', `rf-char-${status}`];
    if (i === position) cls.push('rf-char-active');
    if (ch === ' ') cls.push('rf-char-space');
    chars.push(
      <span
        key={i}
        ref={i === position ? activeRef : undefined}
        className={cls.join(' ')}
        data-i={i}
      >
        {ch === '\n' ? '⏎' : ch}
      </span>,
    );
  }

  const showOverlay = focusLost || paused === true;
  const overlayText = focusLost
    ? (focusLostHint ?? 'Click or press any key to continue')
    : pausedHint;

  return (
    <div
      ref={ref}
      className="rf-typing"
      tabIndex={0}
      role="textbox"
      aria-label={ariaLabel ?? 'typing area'}
      aria-readonly="true"
      onKeyDown={handleKey}
      onFocus={() => setFocusLost(false)}
      onBlur={handleBlur}
      style={{
        fontSize: `calc(var(--fs-type-base) * ${fontScale})`,
        ['--rf-speed' as string]: Math.min(1, Math.max(0, speed)).toFixed(2),
      }}
    >
      {ghostCaret !== null && (
        <span
          className="rf-ghost-caret"
          aria-hidden="true"
          style={{ height: `${ghostCaret.height}px`, transform: `translate(${ghostCaret.x}px, ${ghostCaret.y}px)` }}
        />
      )}
      {caret !== null && (
        <span
          className="rf-typing-caret"
          aria-hidden="true"
          style={{ height: `${caret.height}px`, transform: `translate(${caret.x}px, ${caret.y}px)` }}
        />
      )}
      <div className={`rf-typing-text${shaking ? ' rf-typing-shake' : ''}`}>
        {start > 0 && <span className="rf-char rf-char-ellipsis">… </span>}
        {chars}
        {end < text.length && <span className="rf-char rf-char-ellipsis"> …</span>}
      </div>
      {showOverlay && overlayText !== undefined && (
        <div
          className="rf-typing-overlay"
          {...(focusLost || onResume !== undefined
            ? {
                role: 'button',
                tabIndex: 0,
                onClick: () => (focusLost ? dismissFocusLoss() : onResume?.()),
                onKeyDown: (e: ReactKeyboardEvent<HTMLDivElement>) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    if (focusLost) dismissFocusLoss();
                    else onResume?.();
                  }
                },
              }
            : {})}
        >
          {overlayText}
        </div>
      )}
    </div>
  );
}
