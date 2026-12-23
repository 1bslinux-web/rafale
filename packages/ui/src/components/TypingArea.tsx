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

/** Visible window: 24 characters before the cursor, 240 after (for long lessons). */
const WIN_BEFORE = 24;
const WIN_AFTER = 240;
const BARE_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'];

function isModalOpen(): boolean {
  return document.querySelector('[role="dialog"][aria-modal="true"]') !== null;
}

function shouldLeaveKeyAlone(e: KeyboardEvent): boolean {
  if (isModalOpen() || BARE_KEYS.includes(e.key)) return true;
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  if (e.key === 'Tab' || e.key === 'Escape' || /^F\d{1,2}$/.test(e.key)) return true;
  const target = e.target as HTMLElement | null;
  if (target !== null && typeof target.closest === 'function') {
    if (
      target.isContentEditable ||
      target.closest('button, select, input, textarea, a, [role="tab"], [role="listbox"], .rf-rail, .rf-context') !== null
    ) {
      return true;
    }
  }
  return false;
}

export function TypingArea(props: TypingAreaProps) {
  const {
    text, results, position, fontScale = 1, paused, pausedHint, focusLostHint, onFocusLost, onResume,
    ariaLabel, wrongTick, onKey, onKeyEvent, autoFocus = true, containerRef, ghostIndex, speed = 0,
  } = props;
  const innerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const ghostCaretRef = useRef<HTMLSpanElement | null>(null);
  const borderRef = useRef({ left: 0, top: 0 });
  const ref = containerRef ?? innerRef;
  const [focusLost, setFocusLost] = useState(false);
  const [shaking, setShaking] = useState(false);
  const lastWrongRef = useRef(wrongTick);

  const autoFocusRef = useRef(autoFocus);
  autoFocusRef.current = autoFocus;
  useEffect(() => {
    if (!autoFocusRef.current) return;
    ref.current?.focus();
    setFocusLost(false);
  }, [ref, text]);

  const positionCaret = (el: HTMLElement | null, box: HTMLDivElement | null, target: HTMLSpanElement | null) => {
    if (!target) return;
    if (!el || !box) {
      target.style.display = 'none';
      return;
    }
    const elRect = el.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const x = elRect.left - boxRect.left - borderRef.current.left;
    const y = elRect.top - boxRect.top - borderRef.current.top;
    target.style.display = '';
    target.style.height = `${elRect.height}px`;
    target.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const measureRef = useRef<() => void>(() => {});
  measureRef.current = () => {
    const box = ref.current;
    positionCaret(activeRef.current, box, caretRef.current);
    if (ghostIndex === null || ghostIndex === undefined || !box) {
      if (ghostCaretRef.current) ghostCaretRef.current.style.display = 'none';
    } else {
      const ghostEl = box.querySelector<HTMLElement>(`[data-i="${ghostIndex}"]`);
      positionCaret(ghostEl, box, ghostCaretRef.current);
    }
  };

  // Cache border widths and listen to resize / fonts once per container or fontScale change.
  useLayoutEffect(() => {
    const box = ref.current;
    const updateMetrics = () => {
      if (box && typeof getComputedStyle === 'function') {
        const cs = getComputedStyle(box);
        borderRef.current = {
          left: Number.parseFloat(cs.borderLeftWidth) || 0,
          top: Number.parseFloat(cs.borderTopWidth) || 0,
        };
      }
      measureRef.current();
    };
    updateMetrics();
    let ro: ResizeObserver | null = null;
    if (box && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateMetrics);
      ro.observe(box);
    } else {
      window.addEventListener('resize', updateMetrics);
    }
    let alive = true;
    const fonts = typeof document !== 'undefined' ? (document as Document & { fonts?: FontFaceSet }).fonts : undefined;
    if (fonts?.ready) {
      void fonts.ready.then(() => {
        if (alive) updateMetrics();
      });
    }
    return () => {
      alive = false;
      ro?.disconnect();
      window.removeEventListener('resize', updateMetrics);
    };
  }, [ref, fontScale]);

  // Smooth caret: mutate style directly so keystrokes never trigger a second React render.
  useLayoutEffect(() => {
    positionCaret(activeRef.current, ref.current, caretRef.current);
  }, [ref, position, text, fontScale]);

  // Ghost caret: the character the best run had reached at this point in time.
  useLayoutEffect(() => {
    const box = ref.current;
    if (ghostIndex === null || ghostIndex === undefined || !box) {
      if (ghostCaretRef.current) ghostCaretRef.current.style.display = 'none';
      return;
    }
    const el = box.querySelector<HTMLElement>(`[data-i="${ghostIndex}"]`);
    positionCaret(el, box, ghostCaretRef.current);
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
      if (shouldLeaveKeyAlone(e)) return;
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

  const start = Math.max(0, position - WIN_BEFORE);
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
      <span
        ref={ghostCaretRef}
        className="rf-ghost-caret"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
      <span
        ref={caretRef}
        className="rf-typing-caret"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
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
