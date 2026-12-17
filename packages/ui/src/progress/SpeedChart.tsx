// SpeedChart.tsx — speed of each session over time: one line (2 px) over a light wash, a dashed
// reference line at your average, and a crosshair that snaps to the nearest session with a
// tooltip (date, mode, speed, accuracy). The recent sessions table carries the same values.
import { useMemo, useRef, useState } from 'react';
import type { SessionRecord } from '@rafale/core';
import type { Translator } from '../i18n/i18n';

export interface SpeedChartProps {
  sessions: readonly SessionRecord[];
  t: Translator;
  modeLabel: (mode: SessionRecord['mode']) => string;
  locale: string;
}

const W = 640;
const H = 200;
const PAD = { top: 14, right: 64, bottom: 24, left: 34 };

function niceMax(v: number): number {
  const step = v <= 40 ? 10 : v <= 100 ? 20 : 40;
  return Math.max(step * 2, Math.ceil(v / step) * step);
}

export function SpeedChart({ sessions, t, modeLabel, locale }: SpeedChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const points = sessions;
  const { maxY, ticks, avg, xs, ys } = useMemo(() => {
    const max = niceMax(Math.max(10, ...points.map((s) => s.wpm)));
    const step = max / 4;
    const average = points.length > 0 ? points.reduce((a, s) => a + s.wpm, 0) / points.length : 0;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const n = points.length;
    return {
      maxY: max,
      ticks: [0, step, step * 2, step * 3, max],
      avg: average,
      xs: points.map((_, i) => PAD.left + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW)),
      ys: points.map((s) => PAD.top + innerH - (Math.min(s.wpm, max) / max) * innerH),
    };
  }, [points]);
  const y = (v: number) => PAD.top + (H - PAD.top - PAD.bottom) - (v / maxY) * (H - PAD.top - PAD.bottom);

  if (points.length < 2) {
    return (
      <p className="rf-chart-empty">
        {t('Finish two lessons or tests and your speed will show here.')}
      </p>
    );
  }

  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${ys[i]!.toFixed(1)}`).join(' ');
  const area = `${line} L${xs[xs.length - 1]!.toFixed(1)},${y(0)} L${xs[0]!.toFixed(1)},${y(0)} Z`;
  const last = points.length - 1;
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
  const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' });

  const pick = (clientX: number) => {
    const svg = svgRef.current;
    if (svg === null) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i]! - x) < Math.abs(xs[best]! - x)) best = i;
    setHover(best);
  };
  const h = hover !== null ? points[hover] : undefined;

  return (
    <div className="rf-chart">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${t('Speed per session')}: ${points.length}`}
        tabIndex={0}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover(last)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? last) - 1));
          else if (e.key === 'ArrowRight') setHover((v) => Math.min(last, (v ?? last) + 1));
        }}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line className="rf-chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
            <text className="rf-chart-tick" x={PAD.left - 8} y={y(v) + 4} textAnchor="end">
              {Math.round(v)}
            </text>
          </g>
        ))}
        <path className="rf-chart-area" d={area} />
        <line className="rf-chart-ref" x1={PAD.left} x2={W - PAD.right} y1={y(avg)} y2={y(avg)} />
        <text className="rf-chart-ref-label" x={W - PAD.right + 6} y={y(avg) + 4}>
          {t('average')} {Math.round(avg)}
        </text>
        <path className="rf-chart-line" d={line} />
        <circle className="rf-chart-dot" cx={xs[last]} cy={ys[last]} r={4.5} />
        <text className="rf-chart-end" x={xs[last]! + 8} y={ys[last]! - 8}>
          {Math.round(points[last]!.wpm)}
        </text>
        <text className="rf-chart-tick" x={PAD.left} y={H - 6}>
          {date.format(points[0]!.startedAt)}
        </text>
        <text className="rf-chart-tick" x={W - PAD.right} y={H - 6} textAnchor="end">
          {date.format(points[last]!.startedAt)}
        </text>
        {hover !== null && (
          <g>
            <line className="rf-chart-cross" x1={xs[hover]} x2={xs[hover]} y1={PAD.top} y2={y(0)} />
            <circle className="rf-chart-dot" cx={xs[hover]} cy={ys[hover]} r={4.5} />
          </g>
        )}
      </svg>
      {h !== undefined && hover !== null && (
        <div
          className="rf-chart-tip"
          style={{
            left: `${(xs[hover]! / W) * 100}%`,
            top: `${(ys[hover]! / H) * 100}%`,
            transform: `translate(${xs[hover]! > W * 0.6 ? 'calc(-100% - 12px)' : '12px'}, -50%)`,
          }}
        >
          <b>{Math.round(h.wpm)} wpm</b>
          <span>
            {Math.round(h.accuracy)}% {t('accuracy')}
          </span>
          <span>
            {modeLabel(h.mode)}, {date.format(h.startedAt)} {time.format(h.startedAt)}
          </span>
        </div>
      )}
    </div>
  );
}
