// useArcadeLoop.ts — requestAnimationFrame loop; clamps dt and cleans up.
import { useEffect, useRef } from 'react';

export function useArcadeLoop(
  onFrame: (dtMs: number, nowMs: number) => void,
  active = true,
): void {
  const frameRef = useRef(onFrame);
  frameRef.current = onFrame;

  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(80, Math.max(0, now - last));
      last = now;
      frameRef.current(dt, now);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
}
