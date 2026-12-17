// WordStream.tsx — typed and target text stream with character states and a smooth caret.
// A 3-line viewport: the text moves line by line with transform: translateY;
// the 4th line never peeks in (the inner viewport has overflow: hidden).
import { useLayoutEffect, useRef, useState } from 'react';
import { compareChars } from '@rafale/core';
import type { PracticeStatus } from '@rafale/core';

export interface WordStreamProps {
  targetText: string;
  typed: string;
  status: PracticeStatus;
  className?: string;
  ariaLabel?: string;
}

interface CaretRect {
  left: number;
  top: number;
  height: number;
}

export function WordStream({ targetText, typed, status, className, ariaLabel }: WordStreamProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const [caret, setCaret] = useState<CaretRect | null>(null);
  const [offset, setOffset] = useState(0);
  const { states } = compareChars(targetText, typed);
  const activeIndex = status !== 'finished' && typed.length < targetText.length ? typed.length : -1;

  useLayoutEffect(() => {
    const measure = () => {
      const el = activeRef.current;
      const box = containerRef.current;
      const viewport = viewportRef.current;
      const text = textRef.current;
      if (!el || !box) {
        setCaret(null);
        return;
      }
      const elRect = el.getBoundingClientRect();
      const boxRect = box.getBoundingClientRect();
      const textRect = text?.getBoundingClientRect() ?? boxRect;
      const left = elRect.left - textRect.left;
      const top = elRect.top - textRect.top;
      setCaret({ left, top, height: elRect.height });

      // Scroll by whole lines: keep the active line as the second visible one; the 4th never shows.
      const cs = typeof getComputedStyle === 'function' ? getComputedStyle(box) : null;
      const lineHeight = cs ? Number.parseFloat(cs.lineHeight) : Number.NaN;
      const lh = Number.isFinite(lineHeight) && lineHeight > 0 ? lineHeight : elRect.height || 1;
      const row = Math.max(0, Math.round((top + lh / 2 - lh) / lh + 1) - 1);
      const viewHeight = viewport?.clientHeight ?? 0;
      const textHeight = text?.scrollHeight ?? 0;
      const maxOffset = Math.max(0, textHeight - viewHeight);
      const target = Math.min(maxOffset, Math.max(0, (row - 1) * lh));
      setOffset((prev) => (Math.abs(prev - target) < 0.5 ? prev : target));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [targetText, typed, status]);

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
          style={{ transform: `translateY(-${offset}px)` }}
        >
          {Array.from(targetText).map((ch, i) => {
            const state = states[i] ?? 'pending';
            const active = i === activeIndex;
            const cls = [
              'rf-flow-char',
              state === 'correct' ? 'is-correct' : state === 'wrong' ? 'is-wrong' : 'is-pending',
              active ? 'is-active' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <span
                key={i}
                ref={active ? activeRef : undefined}
                data-index={i}
                className={cls}
              >
                {ch}
              </span>
            );
          })}
          {caret !== null && status !== 'finished' && (
            <span
              className="rf-flow-caret"
              aria-hidden="true"
              style={{ left: `${caret.left}px`, top: `${caret.top}px`, height: `${caret.height}px` }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
