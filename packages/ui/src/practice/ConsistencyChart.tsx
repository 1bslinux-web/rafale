// ConsistencyChart.tsx — SVG consistency chart from the per-second raw WPM samples.
import { identityTranslator, type Translator } from '../i18n/i18n';

export interface ConsistencyChartProps {
  samples: readonly number[];
  height?: number;
  t?: Translator;
}

const WIDTH = 240;

export function ConsistencyChart({ samples, height = 64, t = identityTranslator }: ConsistencyChartProps) {
  const values = samples.map((chars) => Math.max(0, chars) * 12); // chars/s → WPM
  const max = Math.max(12, ...values);
  const points = values.map((v, i) => {
    const x = values.length <= 1 ? WIDTH / 2 : (i / (values.length - 1)) * WIDTH;
    const y = height - 4 - (Math.min(v, max) / max) * (height - 10);
    return [Number(x.toFixed(2)), Number(y.toFixed(2))] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
  const area = points.length > 0 ? `${line} L ${points[points.length - 1]![0]} ${height} L ${points[0]![0]} ${height} Z` : '';

  return (
    <div className="rf-flow-chart" role="img" aria-label={t('Consistency chart')}>
      <svg viewBox={`0 0 ${WIDTH} ${height}`} preserveAspectRatio="none">
        {area !== '' && <path className="rf-flow-chart-fill" d={area} />}
        {line !== '' && <path className="rf-flow-chart-line" d={line} />}
        {points.map(([x, y], i) => (
          <circle
            key={i}
            className="rf-flow-chart-dot"
            cx={x}
            cy={y}
            r={points.length <= 8 ? 2.2 : 1.3}
          />
        ))}
      </svg>
    </div>
  );
}
