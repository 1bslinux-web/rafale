// WarpField.tsx — the speed tunnel behind Survival: streaks fly out of a vanishing point, faster,
// longer and brighter as the typing heats up. Reads the heat from a ref every frame, so typing
// never re-renders it. Not mounted when motion is reduced or the effects are off.
import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';

interface Streak {
  angle: number;
  dist: number;
  speed: number;
  width: number;
  hue: 0 | 1;
}

export interface WarpFieldProps {
  /** 0..1, read every frame. */
  heatRef: MutableRefObject<number>;
  /** Vanishing point as a fraction of the size (default: centre, a little above). */
  focusX?: number;
  focusY?: number;
  /** Streak colours: main and accent (CSS colours resolved once). */
  colors?: readonly [string, string];
}

const COUNT = 140;

function spawn(maxDist: number, fresh: boolean): Streak {
  return {
    angle: Math.random() * Math.PI * 2,
    dist: fresh ? Math.random() * maxDist : 20 + Math.random() * 60,
    speed: 0.4 + Math.random() * 0.9,
    width: 0.6 + Math.random() * 1.4,
    hue: Math.random() < 0.28 ? 1 : 0,
  };
}

export function WarpField({ heatRef, focusX = 0.5, focusY = 0.42, colors = ['#E3D9FC', '#FF7A59'] }: WarpFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (canvas === null || ctx === null) return;
    let width = 0;
    let height = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const maxDist = () => Math.hypot(width, height) * 0.6;
    const streaks: Streak[] = Array.from({ length: COUNT }, () => spawn(maxDist(), true));
    let raf = 0;
    let last = performance.now();
    let shown = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const heat = Math.min(1, Math.max(0, heatRef.current));
      // Ease the drawn heat so the tunnel never jumps.
      shown += (heat - shown) * Math.min(1, dt * 6);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (shown < 0.02) return;
      const cx = width * focusX;
      const cy = height * focusY;
      const reach = maxDist();
      const velocity = 120 + shown * shown * 1900;
      const active = Math.round(COUNT * (0.25 + shown * 0.75));
      ctx.lineCap = 'round';
      for (let n = 0; n < active; n++) {
        const s = streaks[n]!;
        s.dist += s.speed * velocity * dt * (0.4 + s.dist / reach);
        if (s.dist > reach) Object.assign(s, spawn(reach, false));
        const len = (10 + shown * 140) * s.speed * (0.3 + s.dist / reach);
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        const x1 = cx + cos * s.dist;
        const y1 = cy + sin * s.dist;
        const x2 = cx + cos * (s.dist + len);
        const y2 = cy + sin * (s.dist + len);
        const fade = Math.min(1, s.dist / (reach * 0.25));
        ctx.globalAlpha = Math.min(0.9, shown * 0.85 * fade);
        ctx.strokeStyle = colors[s.hue];
        ctx.lineWidth = s.width * (0.6 + shown);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [heatRef, focusX, focusY, colors]);

  return <canvas ref={canvasRef} className="rf-surv-warp" aria-hidden="true" />;
}
