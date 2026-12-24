// format.ts — number and time formatting shared by statistics and results.
import type { SpeedUnit } from '../settings';

/** m:ss, rounded up to whole seconds. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** Speed in the chosen unit: words per minute, or characters per minute (5 × WPM). */
export function speedValue(wpm: number, unit: SpeedUnit): number {
  return unit === 'cpm' ? wpm * 5 : wpm;
}

export function speedUnitLabel(unit: SpeedUnit): string {
  return unit === 'cpm' ? 'cpm' : 'wpm';
}

export function formatSpeed(wpm: number, unit: SpeedUnit): string {
  return Math.round(speedValue(wpm, unit)).toString();
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value >= 99.95 ? '100' : value.toFixed(1).replace(/\.0$/, '');
}

/** A score with the digit grouping of the interface language: "12,540". */
export function formatScore(value: number): string {
  const locale = typeof document === 'undefined' ? '' : document.documentElement.lang;
  return Math.round(value).toLocaleString(locale || 'en');
}

/** Signed seconds with one decimal: "+0.8 s", "−1.2 s" (a true minus sign). */
export function formatLead(ms: number): string {
  const v = Math.abs(ms) / 1000;
  const sign = ms > 0 ? '+' : ms < 0 ? '\u2212' : '';
  return `${sign}${v.toFixed(1)} s`;
}

/** Practice time: "45 s", "12 min", "1 h 05 min". */
export function formatDuration(ms: number, t: (s: string) => string = (s) => s): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  if (totalSec < 60) return `${totalSec} ${t('s')}`;
  const totalMin = Math.round(totalSec / 60);
  if (totalMin < 60) return `${totalMin} ${t('min')}`;
  const h = Math.floor(totalMin / 60);
  return `${h} ${t('h')} ${String(totalMin % 60).padStart(2, '0')} ${t('min')}`;
}

/** Milliseconds per key, rounded: "240 ms". */
export function formatMs(ms: number): string {
  return `${Math.round(ms)} ms`;
}
