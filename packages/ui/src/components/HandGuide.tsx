// HandGuide.tsx — hand guide drawn below the keyboard, showing both hands at once.
// The artwork is the designer drawing from vkeyboardhand (MIT, © 2026 ayuday): the
//   hand-neutral-left / hand-neutral-right groups of svg/hand.svg (clean vector
//   silhouettes plus crease lines), embedded here with attribution. The drawing is
//   never stretched: it scales proportionally (xMidYMid meet).
// Theme tokens: --hand-fill (translucent fill), --hand-outline/--hand-line (crisp outline:
//   dark outer edge, light inner line and creases), --hand-active (translucent highlight:
//   a glowing dot on the active fingertip, sitting on the silhouette).
// MIT attribution: vkeyboardhand 1.0.5 by ayuday — https://github.com/ayuday/vkeyboardhand
//   (full license text in THIRD-PARTY-NOTICES.md).

import { memo, useId } from 'react';
import type { CSSProperties } from 'react';

// ---- artwork data (vkeyboardhand 1.0.5 · svg/hand.svg · MIT · © 2026 ayuday) ----

/** Left hand silhouette — hand-neutral-left (st1). */
const SIL_LEFT =
  'M231.1,381.6c1.3-1.6,6.9-7.4,13-13.5c6.1-6.1,18.6-27.6,22.3-31.9c3.7-4.3,13.5-14.9,15.9-20.2 c2.4-5.3-0.2-22.3,0-27.6s2.7-30.6,1-37.2c-1.7-6.6-4.4-9.3-6.6-13.9s-2.6-6-4.6-7.4s-0.8-13.4-0.4-15.1s1.8-9.4,1.8-12.1 s0-10.4,2.1-16.1s0.7-22.8-2.9-28.2s-6.5-6.7-10.8-7s-9,3.9-10.2,6.5s-2.8,5-4.6,26.2c-2.5,5.7-7.3,10.7-9.4,17.6s-7.7,24.3-9,31.5 s-8.7,17-5.7,11.7c3-5.2,2.7-18,8.3-35s4.9-15.9,4.9-16.8c0-0.9,3.3-4,4.4-11.4c2.1-3.4,6.2-20.3-1.4-25.2 c-0.1-3.5-2.4-5.9-8.7-6.9c-6.3-1-8.6,0.6-10,4.5c-2.3,0.6-5.8,9.1-6.4,16.1c-1.7,1-9.9,9.3-11.5,12.4s-6.1,18.7-7,22.7 c-0.9,4-6.7,29-8.3,31.3c-1.6,2.3-2.3,3.9-1-1c1.3-4.9,7.3-34.4,9.9-39.7s2.9-9.7,10.1-20s6.2-15.3,4.9-18.6 c-1.3-3.3-2.3-6.1-8.4-7.1c-6.1-1-9.6,4.1-9.6,4.1s-3.7,1.1-12.6,10.7c-1.9-3.7-4.5-6.5-4.5-6.5s-1.9-4-7.3-4.8 c-5.4-0.8-7.6,5-7.9,7.1c-1.8,0-5.5,8.3-6.8,16.6c-1.3,8.4-3.4,20.4-5.6,27.5c-2.2,7.1-3.6,13-4.1,18.2s-3.3,12.5-3.8,19.3 c-0.5,6.8-8.4,26.3-8.8,32.5c-0.5,6.2-0.2,27.4-0.8,32.3c-0.6,4.9-1.5,21.4,0,30.9c1.5,9.4,0.8,18.1-0.8,22.8 c-1.6,4.7-7.6,20.3-7.6,20.3H231.1z';

/** Left hand crease lines — hand-neutral-left (st2; those outside the silhouette). */
const CREASES_LEFT: readonly string[] = [
  'M151.6,239.8c2.8-3,5.1-7.6,5.3-12.4c0.2-4.8-0.3-29.7,6-39.2c6.3-9.5,17.8-22.8,17.8-22.8',
  'M263.3,298.1c-1.4-2.6-3.1-4.3-3.1-6.3s1.1-24.9,2.3-33.1c1.1-8.2,6.7-31.9,8.6-36.8',
];

/** Right hand silhouette — hand-neutral-right (st1). */
const SIL_RIGHT =
  'M483.3,379.3c-4.7-9.9-8-19.1-9.3-39.5s1.2-22,0-38.1c-1.2-16.1-2.4-12.6-1.2-24.7c1.1-12.1-5.5-27.8-5.6-33.7 c-0.1-5.9,0.4-26.1-1.4-35.6c-1.8-9.5-6-15.6-9-31.9c-3-16.3-14.4-26.9-21.7-24.5s-8.5,10-7.6,12.8c-3.2-6.3-5.3-10-7.3-12.4 c-2-2.4-7.8-5.2-7.8-5.2s-9-1.9-12.5,6.2c-2.9,0.6-2.9,6.9-2.8,8.6c-0.7-3.8-2-9.2-3.1-10.9c-1.2-1.7-3.5-4.4-6.7-5.8 c-3.2-1.4-11.4-0.9-13.5,0.8c-2.1,1.7-5.9,5.2-5.6,8.6c0.3,3.5,1.4,6.6,1.6,15.5s3.1,27.7,3.7,32.4s8.7,48,8.7,48s-0.3,0.7-0.8,0.2 c-0.4-0.5-9.9-53.3-13.3-61.1c1.3-8.3,2.1-31.8-3.3-37c-2.3-5.2-16.3-9.3-21.6,2.4c-5.3,11.6-3.6,32.4-4.6,40.4s0.1,25.8,1.1,31.1 c-0.7-5.4-2.5-10.4-5.6-13.5s-8.2-6.2-11.8-7.5c-2.9-1-6.6,0.3-8.2,1.9c-0.5,0.5-1.2,1-1.9,1.1c-0.8,0.2-1.5,0.8-1.5,0.8 c0,1.7,1.3,10.2,6,18.6c-1.2,1.8,0.4,9.3-0.9,14.6c-1.3,5.2-2.8,8.8-0.5,14.8c-0.9,1.6,0.3,6,2.3,7.6c-1.2,3.7,0.3,8.4,4.3,18.2 c5,12.3,2.5,25.9,6,32.9s7.7,9.4,12.3,16.6c4.5,7.2,22.1,29.7,29.3,35.4s10.2,11.8,10.2,11.8H483.3z';

/** Right hand crease lines — hand-neutral-right (st2; those outside the silhouette). */
const CREASES_RIGHT: readonly string[] = [
  'M343.1,310.4c0.3-5.1,2.6-13.8,2.8-16.9c0.3-3.1-0.6,1.3-0.8-12.1c-0.1-13.5-1.3-34.7-3.5-44.2 c-2.2-9.5-1.6-11.4-2.6-14.8',
  'M416.4,241.2c-2.2-3.3-4.7-9.1-5-24.5s-4.9-19.1-5-29.7s-7.9-14-9.2-25.6',
  'M443.4,237.4c0.1-3.8,0.2-23-1.8-34.5c-2-11.5-4-15.9-6.4-21c-2.5-5.2-6.7-13.1-7.9-17.7',
];

interface Tip {
  x: number;
  y: number;
}

/** Fingertip centres (artwork units), in order: 0=pinky 1=ring 2=middle 3=index 4=thumb.
 *  Measured from the drawing; the active finger highlight sits here. */
const TIPS_L: readonly Tip[] = [
  // Fingertip centres measured on the silhouette (order: pinky → thumb).
  { x: 169.2, y: 159.6 },
  { x: 199.6, y: 156.1 },
  { x: 229, y: 155.3 },
  { x: 262.2, y: 157.4 },
  { x: 293, y: 210.5 },
];
const TIPS_R: readonly Tip[] = [
  { x: 438.7, y: 157 },
  { x: 410.1, y: 152.3 },
  { x: 381.2, y: 149.8 },
  { x: 353.3, y: 152.8 },
  { x: 321.8, y: 209 },
];

/** Left thumb: hidden in the palm in the source drawing; this visible outline is mirrored
 *  from the right thumb silhouette (vkeyboardhand MIT, modified). */
const LEFT_THUMB_PATH =
  'M 272.5 229 C 274 218, 280 210, 288 206 C 292 204, 298 204.5, 300 209 C 302 215, 298.5 222, 293.5 229 C 289 235, 285.5 240, 284 246';

/** viewBox: combined bounds of both hands plus padding (artwork units). */
const VB = { x: 116, y: 137, w: 374, h: 251 };

/** Wrist fade: fully visible up to this ratio, then fades to zero (softens the hard bottom
 *  edge of the silhouette — a gradient mask applied in HandGuide). */
const HAND_FADE_START = 0.86;
const HAND_FADE_END = 0.985;

export interface HandTip {
  hand: 'L' | 'R';
  /** 0=pinky … 4=thumb */
  finger: number;
}

export interface HandGuideProps {
  /** Visible label for accessibility. */
  title?: string;
  className?: string;
  style?: CSSProperties;
  /** Active hand; null → no highlight. (Single finger compatibility) */
  activeHand?: 'L' | 'R' | null;
  /** Active finger index (0=pinky … 4=thumb); null/undefined → no highlight. */
  activeFinger?: number | null;
  /** Several finger highlights at once (combination guide, e.g. AltGr + 4). */
  activeTips?: readonly HandTip[];
}

export const HandGuide = memo(function HandGuide({
  title,
  className = 'rf-hands',
  style,
  activeHand = null,
  activeFinger = null,
  activeTips,
}: HandGuideProps) {
  // Both hands share one DOM → gradient and mask ids are per instance (React useId).
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `rf-hand-fade-${uid}`;
  const maskId = `rf-hand-mask-${uid}`;
  const tips: Array<{ x: number; y: number }> = [];
  if (activeTips !== undefined) {
    for (const t of activeTips) {
      const source = t.hand === 'L' ? TIPS_L : TIPS_R;
      const tip = source[t.finger];
      if (tip !== undefined) tips.push(tip);
    }
  } else if (activeHand !== null && activeFinger !== null && activeFinger !== undefined) {
    const source = activeHand === 'L' ? TIPS_L : TIPS_R;
    const tip = source[activeFinger];
    if (tip !== undefined) tips.push(tip);
  }

  const activeThumbL =
    activeTips !== undefined
      ? activeTips.some((t) => t.hand === 'L' && t.finger === 4)
      : activeHand === 'L' && activeFinger === 4;

  return (
    <svg
      className={className}
      style={style}
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      role="img"
      aria-label={title ?? 'hand guide'}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        {/* The wrist fades out downwards (linearGradient → mask); the top of the hand stays opaque. */}
        <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1={VB.y} x2="0" y2={VB.y + VB.h}>
          <stop offset="0" stopColor="#fff" />
          <stop offset={HAND_FADE_START} stopColor="#fff" />
          <stop offset={HAND_FADE_END} stopColor="#000" />
        </linearGradient>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={VB.x} y={VB.y} width={VB.w} height={VB.h}>
          <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill={`url(#${gradId})`} />
        </mask>
      </defs>
      <g mask={`url(#${maskId})`}>
        {/* Double outline: translucent fill, dark outer edge and a crisp light inner line. */}
        <path className="rf-hand-body" d={SIL_LEFT} />
        <path className="rf-hand-body-line" d={SIL_LEFT} />
        {/* The left thumb sits inside the palm in the source drawing; it is drawn as a
            highlighted outline only when the left thumb is the target. */}
        {activeThumbL && <path className="rf-hand-thumb is-active" d={LEFT_THUMB_PATH} />}
        {CREASES_LEFT.map((d, i) => (
          <path key={`cl${i}`} className="rf-hand-crease" d={d} />
        ))}
        <path className="rf-hand-body" d={SIL_RIGHT} />
        <path className="rf-hand-body-line" d={SIL_RIGHT} />
        {CREASES_RIGHT.map((d, i) => (
          <path key={`cr${i}`} className="rf-hand-crease" d={d} />
        ))}
      </g>
      {/* Active finger: translucent accent dot with a glowing edge on the tip. Outside the
          mask, so the wrist fade does not touch it; it sits on the silhouette. */}
      {tips.map((tip, i) => (
        <g key={i} className="rf-hand-tip">
          <circle className="rf-hand-tip-halo" cx={tip.x} cy={tip.y} r={13} />
          <circle
            className="rf-hand-tip-active"
            data-hand={activeTips?.[i]?.hand}
            data-finger={activeTips?.[i]?.finger}
            cx={tip.x}
            cy={tip.y}
            r={8}
          />
        </g>
      ))}
    </svg>
  );
});