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
  return unit === 'cpm' ? 'CPM' : 'WPM';
}

export function formatSpeed(wpm: number, unit: SpeedUnit): string {
  return Math.round(speedValue(wpm, unit)).toString();
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value >= 99.95 ? '100' : value.toFixed(1).replace(/\.0$/, '');
}
