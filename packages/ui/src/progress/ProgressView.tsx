// ProgressView.tsx — what the history says: practice time, sessions, best speed, accuracy and
// streak for a period; speed per session; the keyboard heated by how long each key takes; the
// lessons with their stars; the recent sessions. Export, import and clear live in the context bar.
import { useMemo, useRef, useState } from 'react';
import { keyAccuracy, keyAverageMs, summarize, weakCharacters } from '@rafale/core';
import type { Curriculum, HistoryData, KeyStat, LogicalLayout, SessionRecord, StarCount } from '@rafale/core';
import { lessonStars } from '@rafale/core';
import { msg } from '../i18n/i18n';
import type { Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import type { LessonRef } from '../utils/lessons';
import { courseLabel, lessonLabel } from '../utils/lessons';
import { formatDuration, formatMs, formatPercent, formatSpeed, speedUnitLabel } from '../utils/format';
import { charLabel } from '../utils/combo';
import { Segmented } from '../components/ui/Segmented';
import { Dialog } from '../components/ui/Dialog';
import { Icon } from '../components/ui/Icon';
import { SpeedChart } from './SpeedChart';

export type ProgressPeriod = '7d' | '30d' | 'all';

export interface ProgressViewProps {
  history: HistoryData;
  curriculum: Curriculum;
  layout: LogicalLayout;
  speedUnit: SpeedUnit;
  locale: string;
  t: Translator;
  onOpenLesson: (ref: LessonRef) => void;
  onExport: () => void;
  /** Returns false when the file could not be read. */
  onImport: (json: string) => boolean;
  onClear: () => void;
  /** Starts a lesson built from the weakest keys (given weakest first); hidden without it. */
  onPracticeWeakKeys?: (characters: readonly string[]) => void;
  now?: number;
}

const DAY = 86_400_000;
const PERIOD_MS: Record<ProgressPeriod, number> = { '7d': 7 * DAY, '30d': 30 * DAY, all: Number.POSITIVE_INFINITY };

const MODE_LABELS: Record<SessionRecord['mode'], string> = {
  training: msg('Training'),
  flow: msg('Flow'),
  survival: msg('Survival'),
  zen: msg('Zen'),
  arcade: msg('Arcade'),
};

const KEY_ROWS: readonly (readonly string[])[] = [
  ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'],
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'],
  ['IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
];

/** Five steps of one hue, from barely there to full, for "slower". */
export function heatStep(value: number, min: number, max: number): number {
  if (!(max > min)) return 2;
  const k = (value - min) / (max - min);
  return Math.min(4, Math.max(0, Math.floor(k * 5)));
}

function mergeStats(a: KeyStat | undefined, b: KeyStat | undefined): KeyStat | undefined {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return { hits: a.hits + b.hits, samples: a.samples + b.samples, totalMs: a.totalMs + b.totalMs, misses: a.misses + b.misses };
}

export function ProgressView({
  history,
  curriculum,
  layout,
  speedUnit,
  locale,
  t,
  onOpenLesson,
  onExport,
  onImport,
  onClear,
  onPracticeWeakKeys,
  now = Date.now(),
}: ProgressViewProps) {
  const [period, setPeriod] = useState<ProgressPeriod>('30d');
  const since = period === 'all' ? 0 : now - PERIOD_MS[period];
  const summary = useMemo(() => summarize(history, now, since), [history, now, since]);
  const typed = useMemo(
    () => history.sessions.filter((s) => s.startedAt >= since && s.mode !== 'zen' && s.mode !== 'arcade').slice(-80),
    [history, since],
  );
  const recent = useMemo(() => history.sessions.slice(-8).reverse(), [history]);
  const modeLabel = (m: SessionRecord['mode']) => t(MODE_LABELS[m]);
  const [confirmClear, setConfirmClear] = useState(false);
  const [importError, setImportError] = useState(false);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const unit = speedUnitLabel(speedUnit);
  const empty = history.sessions.length === 0;
  const weakChars = useMemo(
    () => weakCharacters(history.keyStats[layout.id] ?? {}),
    [history.keyStats, layout.id],
  );

  return (
    <>
      <header className="rf-context">
        <h2 className="rf-context-title">{t('Progress')}</h2>
        <Segmented
          ariaLabel={t('Period')}
          value={period}
          onChange={setPeriod}
          options={[
            { id: '7d', label: t('7 days') },
            { id: '30d', label: t('30 days') },
            { id: 'all', label: t('All time') },
          ]}
        />
        <span className="rf-spacer" />
        <button type="button" className="rf-btn rf-btn-ghost" onClick={onExport} disabled={empty}>
          <Icon name="upload" size={16} />
          <span className="rf-btn-label">{t('Export')}</span>
        </button>
        <button type="button" className="rf-btn rf-btn-ghost" onClick={() => fileRef.current?.click()}>
          <Icon name="file" size={16} />
          <span className="rf-btn-label">{t('Import')}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file === undefined) return;
            const json = await file.text();
            setImportError(false);
            if (empty) {
              setImportError(!onImport(json));
            } else {
              setPendingImport(json);
            }
          }}
        />
        <button
          type="button"
          className={`rf-btn rf-btn-ghost${confirmClear ? ' rf-btn-danger' : ''}`}
          disabled={empty}
          onClick={() => {
            if (confirmClear) {
              onClear();
              setConfirmClear(false);
            } else setConfirmClear(true);
          }}
          onBlur={() => setConfirmClear(false)}
        >
          <Icon name="trash" size={16} />
          <span className="rf-btn-label">{confirmClear ? t('Click again to clear') : t('Clear')}</span>
        </button>
      </header>
      <main className="rf-main rf-main-progress">
        {importError && (
          <p className="rf-progress-error" role="alert">
            {t('That file is not a Rafale history export.')}
          </p>
        )}
        {empty ? (
          <div className="rf-progress-empty">
            <h3>{t('Nothing here yet')}</h3>
            <p>{t('Finish a lesson, a test or a round and it will be counted here: your speed, your accuracy and the keys that slow you down.')}</p>
          </div>
        ) : (
          <>
            <dl className="rf-progress-summary">
              <div>
                <dt>{t('Practice time')}</dt>
                <dd>{formatDuration(summary.totalMs, t)}</dd>
              </div>
              <div>
                <dt>{t('Sessions')}</dt>
                <dd>{summary.sessions}</dd>
              </div>
              <div>
                <dt>{t('Best speed')}</dt>
                <dd>
                  {formatSpeed(summary.bestWpm, speedUnit)} <small>{unit}</small>
                </dd>
              </div>
              <div>
                <dt>{t('Accuracy')}</dt>
                <dd>{formatPercent(summary.accuracy)}%</dd>
              </div>
              <div>
                <dt>{t('Days in a row')}</dt>
                <dd>{summary.streakDays}</dd>
              </div>
            </dl>

            <div className="rf-progress-grid">
              <section className="rf-progress-block rf-progress-speed" aria-labelledby="rf-pg-speed">
                <h3 id="rf-pg-speed">{t('Speed per session')}</h3>
                <SpeedChart sessions={typed} t={t} modeLabel={modeLabel} locale={locale} />
              </section>
              <section className="rf-progress-block" aria-labelledby="rf-pg-keys">
                <h3 id="rf-pg-keys">{t('Your keys')}</h3>
                <KeyHeatmap layout={layout} stats={history.keyStats[layout.id]} t={t} />
                {weakChars.length > 0 && onPracticeWeakKeys !== undefined && (
                  <button
                    type="button"
                    className="rf-btn rf-btn-ghost rf-progress-weak"
                    onClick={() => onPracticeWeakKeys(weakChars)}
                  >
                    <Icon name="target" size={16} />
                    <span className="rf-btn-label">{t('Practice weak keys')}</span>
                  </button>
                )}
              </section>
              <section className="rf-progress-block" aria-labelledby="rf-pg-lessons">
                <h3 id="rf-pg-lessons">{t('Lessons')}</h3>
                <LessonMap curriculum={curriculum} stars={lessonStars(history, layout.id)} t={t} onOpen={onOpenLesson} />
              </section>
              <section className="rf-progress-block" aria-labelledby="rf-pg-recent">
                <h3 id="rf-pg-recent">{t('Recent sessions')}</h3>
                <RecentTable sessions={recent} t={t} locale={locale} modeLabel={modeLabel} speedUnit={speedUnit} />
              </section>
            </div>
          </>
        )}
      </main>
      <Dialog
        open={pendingImport !== null}
        onClose={() => setPendingImport(null)}
        ariaLabel={t('Import history')}
        className="rf-confirm"
      >
        <h2 className="rf-confirm-title">{t('Replace your history?')}</h2>
        <p className="rf-confirm-text">
          {t('Importing replaces the history saved on this computer. This cannot be undone.')}
        </p>
        <div className="rf-confirm-actions">
          <button type="button" className="rf-btn rf-btn-ghost" onClick={() => setPendingImport(null)}>
            {t('Cancel')}
          </button>
          <button
            type="button"
            className="rf-btn rf-btn-danger"
            onClick={() => {
              const json = pendingImport;
              setPendingImport(null);
              if (json !== null) setImportError(!onImport(json));
            }}
          >
            {t('Replace')}
          </button>
        </div>
      </Dialog>
    </>
  );
}

function KeyHeatmap({ layout, stats, t }: { layout: LogicalLayout; stats: Record<string, KeyStat> | undefined; t: Translator }) {
  const [focus, setFocus] = useState<string | null>(null);
  const cells = useMemo(
    () =>
      KEY_ROWS.map((row) =>
        row
          .map((code) => {
            const cap = layout.keys[code];
            const ch = cap?.normal;
            if (ch === undefined || ch.length !== 1) return null;
            const shifted = cap?.shift;
            const stat = mergeStats(stats?.[ch], shifted !== undefined && shifted !== ch ? stats?.[shifted] : undefined);
            return { code, ch, stat };
          })
          .filter((c): c is { code: string; ch: string; stat: KeyStat | undefined } => c !== null),
      ),
    [layout, stats],
  );
  const measured = cells.flat().filter((c) => c.stat !== undefined && c.stat.samples >= 3);
  if (measured.length === 0) {
    return <p className="rf-chart-empty">{t('Type a little more and your slowest keys will light up here.')}</p>;
  }
  const avgs = measured.map((c) => keyAverageMs(c.stat!));
  const min = Math.min(...avgs);
  const max = Math.max(...avgs);
  const focused = focus !== null ? cells.flat().find((c) => c.code === focus) : undefined;
  return (
    <div className="rf-heat">
      <div className="rf-heat-board" onPointerLeave={() => setFocus(null)}>
        {cells.map((row, r) => (
          <div key={r} className="rf-heat-row" style={{ paddingInlineStart: `${r * 14}px` }}>
            {row.map((c) => {
              const enough = c.stat !== undefined && c.stat.samples >= 3;
              const step = enough ? heatStep(keyAverageMs(c.stat!), min, max) : -1;
              const weak = c.stat !== undefined && c.stat.hits >= 5 && keyAccuracy(c.stat) < 95;
              return (
                <span
                  key={c.code}
                  className={`rf-heat-key${weak ? ' is-weak' : ''}`}
                  data-step={step}
                  tabIndex={0}
                  onPointerEnter={() => setFocus(c.code)}
                  onFocus={() => setFocus(c.code)}
                  onBlur={() => setFocus(null)}
                  aria-label={
                    enough
                      ? `${charLabel(c.ch, t)}: ${formatMs(keyAverageMs(c.stat!))}, ${formatPercent(keyAccuracy(c.stat!))}%`
                      : `${charLabel(c.ch, t)}: ${t('not enough data')}`
                  }
                >
                  {c.ch}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="rf-heat-foot">
        <p className="rf-heat-readout" aria-live="polite">
          {focused !== undefined && focused.stat !== undefined && focused.stat.samples >= 3 ? (
            <>
              <b>{charLabel(focused.ch, t)}</b> {formatMs(keyAverageMs(focused.stat))}, {formatPercent(keyAccuracy(focused.stat))}%{' '}
              {t('accuracy')}, {focused.stat.hits} {t('presses')}
            </>
          ) : (
            t('Brighter keys take you longer. A rose mark means more than 5% misses.')
          )}
        </p>
        <span className="rf-heat-legend" aria-hidden="true">
          {formatMs(min)}
          {[0, 1, 2, 3, 4].map((s) => (
            <i key={s} data-step={s} />
          ))}
          {formatMs(max)}
        </span>
      </div>
    </div>
  );
}

function LessonMap({
  curriculum,
  stars,
  t,
  onOpen,
}: {
  curriculum: Curriculum;
  stars: ReadonlyMap<string, StarCount>;
  t: Translator;
  onOpen: (ref: LessonRef) => void;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  let focusedLabel = '';
  return (
    <div className="rf-lessonmap">
      {curriculum.courses.map((c, i) => {
        const passed = c.lessons.filter((l) => (stars.get(`${c.id}:${l.id}`) ?? 0) >= 2).length;
        return (
          <div key={c.id} className="rf-lessonmap-row">
            <span className="rf-lessonmap-course" title={courseLabel(c, i, t)}>
              {courseLabel(c, i, t)}
            </span>
            <span className="rf-lessonmap-cells">
              {c.lessons.map((l) => {
                const key = `${c.id}:${l.id}`;
                const s = stars.get(key);
                const label = `${lessonLabel(l, t)}: ${s === undefined ? t('not typed yet') : `${s}/3`}`;
                if (focus === key) focusedLabel = label;
                return (
                  <button
                    key={l.id}
                    type="button"
                    className="rf-lessonmap-cell"
                    data-stars={s ?? -1}
                    aria-label={label}
                    onPointerEnter={() => setFocus(key)}
                    onPointerLeave={() => setFocus(null)}
                    onFocus={() => setFocus(key)}
                    onBlur={() => setFocus(null)}
                    onClick={() => onOpen({ courseId: c.id, lessonId: l.id })}
                  />
                );
              })}
            </span>
            <span className="rf-lessonmap-count">
              {passed}/{c.lessons.length}
            </span>
          </div>
        );
      })}
      <p className="rf-heat-readout" aria-live="polite">
        {focusedLabel !== '' ? focusedLabel : t('Each square is a lesson; brighter means more stars. Click one to open it.')}
      </p>
    </div>
  );
}

function RecentTable({
  sessions,
  t,
  locale,
  modeLabel,
  speedUnit,
}: {
  sessions: readonly SessionRecord[];
  t: Translator;
  locale: string;
  modeLabel: (m: SessionRecord['mode']) => string;
  speedUnit: SpeedUnit;
}) {
  const when = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <table className="rf-recent">
      <thead>
        <tr>
          <th scope="col">{t('When')}</th>
          <th scope="col">{t('Mode')}</th>
          <th scope="col" className="is-num">
            {t('Speed')}
          </th>
          <th scope="col" className="is-num">
            {t('Accuracy')}
          </th>
          <th scope="col" className="is-num">
            {t('Result')}
          </th>
        </tr>
      </thead>
      <tbody>
        {sessions.map((s) => (
          <tr key={s.id}>
            <td>{when.format(s.startedAt)}</td>
            <td>{modeLabel(s.mode)}</td>
            <td className="is-num">{formatSpeed(s.wpm, speedUnit)}</td>
            <td className="is-num">{formatPercent(s.accuracy)}%</td>
            <td className="is-num">
              {s.stars !== undefined ? '\u2605'.repeat(s.stars) + '\u2606'.repeat(3 - s.stars) : s.score !== undefined ? s.score : ''}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
