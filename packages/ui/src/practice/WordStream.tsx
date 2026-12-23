// WordStream.tsx — typed and target text stream with character states and a smooth caret.
// A 3-line viewport: the text moves line by line with transform: translateY;
// the 4th line never peeks in (the inner viewport has overflow: hidden).
import { useLayoutEffect, useRef } from 'react';
import type { PracticeStatus } from '@rafale/core';

export interface WordStreamProps {
  targetText: string;
  typed: string;
  /** Wrong keys typed while the caret waits at a space; the space then shows as wrong. */
  extra?: number;
  status: PracticeStatus;
  className?: string;
  ariaLabel?: string;
  /** Position of the ghost (best run); null or undefined hides it. */
  ghostIndex?: number | null;
}

const WIN_AHEAD = 450;
const WIN_BACK_TRIGGER = 600;
const WIN_BACK_KEEP = 300;

export function WordStream({ targetText, typed, extra = 0, status, className, ariaLabel, ghostIndex }: WordStreamProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const ghostRef = useRef<HTMLSpanElement | null>(null);
  const lineHeightRef = useRef(0);
  const activeIndex = status !== 'finished' && typed.length < targetText.length ? typed.length : -1;

  const measureCaretAndOffset = () => {
    const el = activeRef.current;
    const box = containerRef.current;
    const viewport = viewportRef.current;
    const text = textRef.current;
    const caret = caretRef.current;
    if (!el || !box || status === 'finished') {
      if (caret) caret.style.display = 'none';
      return;
    }
    const elRect = el.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    const textRect = text?.getBoundingClientRect() ?? boxRect;
    const left = elRect.left - textRect.left;
    const top = elRect.top - textRect.top;
    if (caret) {
      caret.style.display = '';
      caret.style.height = `${elRect.height}px`;
      caret.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }

    // Scroll by whole lines: keep the active line as the second visible one; the 4th never shows.
    const cachedLh = lineHeightRef.current;
    const lh = Number.isFinite(cachedLh) && cachedLh > 0 ? cachedLh : elRect.height || 1;
    const row = Math.max(0, Math.round((top + lh / 2 - lh) / lh + 1) - 1);
    const viewHeight = viewport?.clientHeight ?? 0;
    const textHeight = text?.scrollHeight ?? 0;
    const maxOffset = Math.max(0, textHeight - viewHeight);
    const target = Math.min(maxOffset, Math.max(0, (row - 1) * lh));
    if (text) text.style.transform = `translateY(-${target}px)`;
  };

  const measureGhost = () => {
    const text = textRef.current;
    const ghost = ghostRef.current;
    if (!ghost) return;
    if (ghostIndex === null || ghostIndex === undefined || text === null || status === 'finished') {
      ghost.style.display = 'none';
      return;
    }
    const el = text.querySelector<HTMLElement>(`[data-index="${ghostIndex}"]`);
    if (el === null) {
      ghost.style.display = 'none';
      return;
    }
    const elRect = el.getBoundingClientRect();
    const textRect = text.getBoundingClientRect();
    const left = elRect.left - textRect.left;
    const top = elRect.top - textRect.top;
    ghost.style.display = '';
    ghost.style.height = `${elRect.height}px`;
    ghost.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };

  const measureAllRef = useRef<() => void>(() => {});
  measureAllRef.current = () => {
    measureCaretAndOffset();
    measureGhost();
  };

  // Cache line-height and observe resize / font readiness once per mount.
  useLayoutEffect(() => {
    const box = containerRef.current;
    const updateMetrics = () => {
      if (box && typeof getComputedStyle === 'function') {
        const parsed = Number.parseFloat(getComputedStyle(box).lineHeight);
        lineHeightRef.current = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      }
      measureAllRef.current();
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
  }, []);

  useLayoutEffect(() => {
    measureCaretAndOffset();
  }, [targetText, typed, status]);

  useLayoutEffect(() => {
    measureGhost();
  }, [ghostIndex, targetText, status, typed.length]);

  const cursor = activeIndex >= 0 ? activeIndex : typed.length;
  let renderStart = 0;
  if (cursor > WIN_BACK_TRIGGER) {
    const cutNl = targetText.lastIndexOf('\n', cursor - WIN_BACK_KEEP);
    renderStart = cutNl >= 0 ? cutNl + 1 : 0;
  }
  const renderEnd = Math.min(targetText.length, cursor + WIN_AHEAD);

  const chars = [];
  for (let i = renderStart; i < renderEnd; i++) {
    const ch = targetText[i]!;
    const active = i === activeIndex;
    const waiting = active && extra > 0;
    const stateCls = i >= typed.length && !waiting ? 'is-pending' : typed[i] === ch ? 'is-correct' : 'is-wrong';
    chars.push(
      <span
        key={i}
        ref={active ? activeRef : undefined}
        data-index={i}
        className={active ? `rf-flow-char ${stateCls} is-active` : `rf-flow-char ${stateCls}`}
      >
        {ch}
      </span>,
    );
  }

  return (
    <div
      ref={containerRef}
      className={`rf-flow-stream${className ? ` ${className}` : ''}`}
      aria-label={ariaLabel ?? 'Test text'}
    >
      <div className="rf-flow-stream-view" ref={viewportRef}>
        <div
          className="rf-flow-stream-text"
          ref={textRef}
          style={{ transform: 'translateY(0px)' }}
        >
          {chars}
          {status !== 'finished' && (
            <span
              ref={ghostRef}
              className="rf-flow-ghost"
              aria-hidden="true"
              style={{ display: 'none' }}
            />
          )}
          {status !== 'finished' && (
            <span
              ref={caretRef}
              className="rf-flow-caret"
              aria-hidden="true"
              style={{ display: 'none' }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
