// Icon.tsx — hand-drawn inline SVG icon set, platform independent (no emoji, no dependency).
import type { CSSProperties } from 'react';

export type IconName =
  | 'keyboard'
  | 'settings'
  | 'close'
  | 'restart'
  | 'pause'
  | 'play'
  | 'chevronDown'
  | 'volume'
  | 'volumeOff'
  | 'check'
  | 'target'
  | 'flow'
  | 'ship'
  | 'star'
  | 'trophy'
  | 'bolt'
  | 'menu'
  | 'stopwatch'
  | 'zen'
  | 'chart'
  | 'ghost'
  | 'file'
  | 'upload'
  | 'trash'
  | 'globe'
  | 'shield'
  | 'battery';

export interface IconProps {
  name: IconName;
  /** Not given when purely decorative (aria-hidden); the accessible name when meaningful. */
  label?: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** 24px grid, 1.75 stroke, currentColor. */
const PATHS: Readonly<Record<IconName, readonly string[]>> = {
  keyboard: [
    'M3 6.5h18a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 16V8A1.5 1.5 0 0 1 3 6.5Z',
    'M5 10h.01M8.5 10h.01M12 10h.01M15.5 10h.01M19 10h.01M7 13.5h10',
  ],
  settings: [
    'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
    'M19.4 13.5a7.7 7.7 0 0 0 0-3l1.7-1.3-1.7-2.9-2 .8a7.8 7.8 0 0 0-2.6-1.5L14.5 3h-3.4l-.3 2.1a7.8 7.8 0 0 0-2.6 1.5l-2-.8-1.7 2.9 1.7 1.3a7.7 7.7 0 0 0 0 3l-1.7 1.3 1.7 2.9 2-.8a7.8 7.8 0 0 0 2.6 1.5l.3 2.1h3.4l.3-2.1a7.8 7.8 0 0 0 2.6-1.5l2 .8 1.7-2.9-1.7-1.3Z',
  ],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  globe: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
    'M3.2 12h17.6',
    'M12 3a13.2 13.2 0 0 1 3.6 9 13.2 13.2 0 0 1-3.6 9 13.2 13.2 0 0 1-3.6-9A13.2 13.2 0 0 1 12 3Z',
  ],
  restart: ['M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5', 'M3.5 4v4.5H8'],
  pause: ['M9 5.5v13', 'M15 5.5v13'],
  play: ['M8 5.5v13l10-6.5-10-6.5Z'],
  chevronDown: ['M6 9.5l6 6 6-6'],
  volume: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z', 'M15.5 9a4.2 4.2 0 0 1 0 6', 'M18 6.5a7.6 7.6 0 0 1 0 11'],
  volumeOff: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z', 'M16 9.5l5 5', 'M21 9.5l-5 5'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  target: [
    'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z',
    'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
    'M12 12.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1Z',
  ],
  flow: ['M3 8.5c3-3 6 3 9 0s6-3 9 0', 'M3 15.5c3-3 6 3 9 0s6-3 9 0'],
  ship: ['M12 2.8 5.5 19l6.5-3.6 6.5 3.6L12 2.8Z', 'M12 15.4v5.8'],
  star: ['M12 3.3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.3l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3.3Z'],
  trophy: [
    'M7.5 4h9v5a4.5 4.5 0 0 1-9 0V4Z',
    'M7.5 6H4.5a3 3 0 0 0 3 3.5M16.5 6h3a3 3 0 0 1-3 3.5',
    'M12 13.5v3.5M8.5 20.5h7M9.5 17h5v3.5h-5z',
  ],
  bolt: ['M13 2.8 5.5 13.5H11l-1 7.7 7.5-10.7H12l1-7.7Z'],
  shield: ['M12 3l7.5 2.8v5.4c0 4.6-3.1 7.9-7.5 9.8-4.4-1.9-7.5-5.2-7.5-9.8V5.8L12 3Z'],
  battery: [
    'M4 7.5h14a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 15V9A1.5 1.5 0 0 1 4 7.5Z',
    'M22 10.5v3',
    'M11.8 9.5 9.5 12.3h3l-2.3 2.7',
  ],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  stopwatch: [
    'M12 21a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z',
    'M12 10v3.8l2.6 1.6',
    'M9.5 2.5h5M12 2.5V6',
    'M18.4 7.1l1.4-1.4',
  ],
  zen: ['M18.8 8.6A8 8 0 1 0 17.2 18', 'M18.8 8.6c.5 1 .8 2.2.8 3.4'],
  chart: ['M3.5 20.5h17', 'M5.5 16l4-4.5 3.5 3 6-7', 'M15.5 7.5h3.5V11'],
  ghost: [
    'M6 20.5V11a6 6 0 1 1 12 0v9.5l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6Z',
    'M9.5 11h.01M14.5 11h.01',
  ],
  file: [
    'M6.5 3h7.5l4.5 4.5V20a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z',
    'M13.5 3v5h5',
    'M8.5 13h7M8.5 16.5h5',
  ],
  upload: ['M12 15.5V4', 'M7.5 8.5 12 4l4.5 4.5', 'M4.5 15v4a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-4'],
  trash: ['M4.5 6.5h15', 'M9.5 6.5V4.5h5v2', 'M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5l1-13'],
};

export function Icon({ name, label, size = 18, className, style }: IconProps) {
  const decorative = label === undefined || label.trim() === '';
  const classes = ['rf-icon', className ?? ''].filter((c) => c.length > 0).join(' ');
  return (
    <svg
      className={classes}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      {...(decorative
        ? { 'aria-hidden': true as const, focusable: 'false' as const }
        : { role: 'img', 'aria-label': label })}
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
