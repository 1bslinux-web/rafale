// StumbleList.tsx — "where you slowed down": the keys that took longest or were missed in the
// last attempt, with the combination they need on the selected layout.
import type { LogicalLayout, StumbleReport } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import { charLabel, comboText } from '../utils/combo';
import { formatMs } from '../utils/format';

export interface StumbleListProps {
  report: StumbleReport;
  layout: LogicalLayout;
  t: Translator;
  /** At most this many keys (default 5). */
  limit?: number;
}

interface Row {
  char: string;
  avgMs: number;
  misses: number;
}

/** Slow keys first (slowest first), then missed keys that were not slow. */
export function stumbleRows(report: StumbleReport, limit = 5): Row[] {
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const c of report.slowest) {
    rows.push({ char: c.char, avgMs: c.avgMs, misses: c.misses });
    seen.add(c.char);
  }
  for (const c of report.missed) {
    if (seen.has(c.char)) continue;
    rows.push({ char: c.char, avgMs: c.avgMs, misses: c.misses });
    seen.add(c.char);
  }
  return rows.slice(0, limit);
}

export function StumbleList({ report, layout, t, limit = 5 }: StumbleListProps) {
  const rows = stumbleRows(report, limit);
  const maxMs = Math.max(report.avgMs, ...rows.map((r) => r.avgMs));
  return (
    <section className="rf-stumble" aria-labelledby="rf-stumble-title">
      <h3 id="rf-stumble-title" className="rf-stumble-title">
        {t('Where you slowed down')}
      </h3>
      {rows.length === 0 ? (
        <p className="rf-stumble-empty">{t('No key held you back. Your rhythm was even.')}</p>
      ) : (
        <ol className="rf-stumble-list">
          {rows.map((r) => {
            const combo = comboText(layout, r.char, t);
            return (
              <li key={r.char} className="rf-stumble-row">
                <kbd className={`rf-stumble-key${r.char === ' ' ? ' is-wide' : ''}`}>{charLabel(r.char, t)}</kbd>
                <span className="rf-stumble-mid">
                  {combo !== null && <span className="rf-stumble-how">{combo}</span>}
                  <span className="rf-stumble-bar" aria-hidden="true">
                    <i style={{ width: `${maxMs > 0 ? Math.max(4, (r.avgMs / maxMs) * 100) : 0}%` }} />
                  </span>
                </span>
                <span className="rf-stumble-end">
                  {r.avgMs > 0 && <span className="rf-stumble-ms">{formatMs(r.avgMs)}</span>}
                  {r.misses > 0 && (
                    <span className="rf-stumble-miss">
                      {r.misses} {r.misses === 1 ? t('miss') : t('misses')}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {report.avgMs > 0 && (
        <p className="rf-stumble-avg">
          {t('Your average per key')} <b>{formatMs(report.avgMs)}</b>
        </p>
      )}
    </section>
  );
}
