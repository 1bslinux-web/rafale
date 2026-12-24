// SmartKeyboard.tsx — smart keyboard view in 3 layers:
// logical layout (4 layers + dead keys) × physical geometry (ISO/ANSI, laptop/TKL/full, Win/Mac).
// Every key the target combination needs (target + modifiers) lights up at once;
// the hand guide can show several fingers.
import { memo, useEffect, useLayoutEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { KeyCap, KeyCode, LayerName, LogicalLayout } from '@rafale/core';
import { HandGuide, type HandTip } from './HandGuide';
import type { GeometryKey, PhysicalGeometry } from '../keyboards/types';
import { comboHighlightKeys, type ComboSteps } from '../keyboards/highlight';
import { colon, identityTranslator, msg, type Translator } from '../i18n/i18n';
import { fitKeyUnit, KEY_UNIT_MAX, KEY_UNIT_MIN } from '../utils/fit';
export interface SmartKeyboardProps {
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  combo?: ComboSteps | null;
  activeStep?: number;
  pressedKeys?: ReadonlySet<KeyCode>;
  /** When true, toggles pressed state directly on keycap DOM nodes without React re-renders. */
  trackPressed?: boolean;
  showFingerColors?: boolean;
  showHands?: boolean;
  activeTips?: readonly HandTip[];
  compact?: boolean;
  /** true: --sk-u is computed with ResizeObserver + fitKeyUnit to fill the container (stage). */
  fit?: boolean;
  t?: Translator;
  className?: string;
  ariaLabel?: string;
}

function symbolFor(ch: string): string {
  if (ch === ' ') return '␣';
  if (ch === '\n' || ch === '\r') return '↵';
  if (ch === '\t') return '⇥';
  if (ch === '\b') return '⌫';
  return ch;
}

const FINGER_LABELS: Readonly<Record<'L' | 'R', readonly string[]>> = {
  L: [msg('Left pinky'), msg('Left ring'), msg('Left middle'), msg('Left index'), msg('Left thumb')],
  R: [msg('Right pinky'), msg('Right ring'), msg('Right middle'), msg('Right index'), msg('Right thumb')],
};

/** activeTips → readable finger label (e.g. "Left thumb", "Right index"), translated with t. */
export function fingerLabel(tip: HandTip, t: Translator = identityTranslator): string {
  const label = FINGER_LABELS[tip.hand === 'L' ? 'L' : 'R'][tip.finger];
  return label === undefined ? '' : t(label);
}

function hasAnyLayer(cap: KeyCap): LayerName[] {
  const layers: LayerName[] = [];
  if (cap.shift !== undefined) layers.push('shift');
  if (cap.altGr !== undefined) layers.push('altGr');
  if (cap.shiftAltGr !== undefined) layers.push('shiftAltGr');
  return layers;
}

export const SmartKeyboard = memo(function SmartKeyboard(props: SmartKeyboardProps) {
  const {
    layout,
    geometry,
    combo = null,
    activeStep = 0,
    pressedKeys,
    trackPressed = false,
    showFingerColors = false,
    showHands = false,
    activeTips,
    compact = false,
    fit = false,
    t = identityTranslator,
    className,
    ariaLabel,
  } = props;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const handsRef = useRef<HTMLDivElement | null>(null);

  // Direct DOM key-press highlight: zero React re-renders on keydown/keyup.
  useEffect(() => {
    if (!trackPressed) return;
    const board = boardRef.current;
    if (!board) return;
    const keyEls = new Map<string, HTMLElement>();
    for (const el of board.querySelectorAll<HTMLElement>('[data-code]')) {
      const code = el.dataset.code;
      if (code) keyEls.set(code, el);
    }
    const pressed = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat || !e.code) return;
      const el = keyEls.get(e.code);
      if (!el || pressed.has(e.code)) return;
      pressed.add(e.code);
      el.classList.add('rf-sk-key-pressed');
    };
    const onUp = (e: KeyboardEvent) => {
      if (!pressed.delete(e.code)) return;
      keyEls.get(e.code)?.classList.remove('rf-sk-key-pressed');
    };
    const clear = () => {
      for (const code of pressed) keyEls.get(code)?.classList.remove('rf-sk-key-pressed');
      pressed.clear();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', clear);
    return () => {
      clear();
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', clear);
    };
  }, [trackPressed, geometry]);

  // Stage mode: compute 1u from the available width and height (minus the hand guide).
  useLayoutEffect(() => {
    if (compact || !fit) return;
    const root = rootRef.current;
    if (root === null) return;
    const apply = () => {
      const rect = root.getBoundingClientRect();
      // On wide screens the hands sit beside the keyboard (flex-direction: row); below it on narrow ones.
      const row = typeof getComputedStyle === 'function' && getComputedStyle(root).flexDirection === 'row';
      const handsRect = handsRef.current?.getBoundingClientRect();
      const reserveW = row && handsRect !== undefined ? handsRect.width + 24 : 0;
      const reserveH = !row && handsRect !== undefined ? handsRect.height : 0;
      const u = fitKeyUnit(
        rect.width - reserveW - 6,
        Math.max(0, rect.height - reserveH - 8),
        geometry.width,
        geometry.height,
        KEY_UNIT_MIN,
        KEY_UNIT_MAX,
      );
      root.style.setProperty('--sk-u', `${u}px`);
    };
    apply();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(apply);
      ro.observe(root);
      if (handsRef.current !== null) ro.observe(handsRef.current);
    }
    window.addEventListener('resize', apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', apply);
    };
  }, [compact, fit, geometry.width, geometry.height, showHands, layout.id]);

  // A laptop keyboard has free space above its arrow keys: the hands go there and the keyboard gets
  // the whole width. Other shapes keep the hands beside it (or below, on narrow screens).
  const handsInside = fit && showHands && geometry.options.formFactor === 'laptop';
  const hands = showHands && (
    <div className="rf-sk-hands-wrap" ref={handsInside ? undefined : handsRef}>
      <HandGuide title={t('hand guide')} activeTips={activeTips} />
      {activeTips !== undefined && activeTips.length > 0 && (
        <p className="rf-sk-finger-labels" aria-live="polite">
          {t('Use')}{colon(t)}{activeTips.map((tip) => fingerLabel(tip, t)).join(' + ')}
        </p>
      )}
      <p className="rf-sk-hands-credit">Hand artwork: vkeyboardhand (MIT)</p>
    </div>
  );

  const highlights = comboHighlightKeys(geometry, combo, activeStep);
  const boardStyle = {
    '--sk-w': geometry.width,
    '--sk-h': geometry.height,
  } as CSSProperties;
  const rootClass = [
    'rf-sk',
    compact ? 'rf-sk--compact' : '',
    fit ? 'rf-sk--fit' : '',
    showFingerColors ? 'rf-sk--zones' : '',
    className ?? '',
  ]
    .filter((s) => s.length > 0)
    .join(' ');

  return (
    <div
      ref={rootRef}
      className={rootClass}
      role="group"
      aria-label={ariaLabel ?? `${t('Virtual keyboard')} ${layout.name}`}
    >
      <div className="rf-sk-scroll">
        <div ref={boardRef} className="rf-sk-board" style={boardStyle} data-geometry={geometry.id}>
          {geometry.keys.map((gk) => (
            <SmartKey
              key={gk.code}
              gk={gk}
              cap={layout.keys[gk.code]}
              mark={highlights.get(gk.code) ?? null}
              pressed={pressedKeys?.has(gk.code) ?? false}
            />
          ))}
          {handsInside && hands}
        </div>
      </div>
      {!handsInside && hands}
    </div>
  );
});

const SmartKey = memo(function SmartKey({
  gk,
  cap,
  mark,
  pressed,
}: {
  gk: GeometryKey;
  cap: KeyCap | undefined;
  mark: 'target' | 'mod' | null;
  pressed: boolean;
}) {
  const cls = ['rf-sk-key'];
  if (mark === 'target' || mark === 'mod') cls.push('rf-sk-key-next');
  if (mark === 'mod') cls.push('rf-sk-key-mod');
  if (pressed) cls.push('rf-sk-key-pressed');
  if (cap?.dead && cap.dead.length > 0) cls.push('rf-sk-key-dead');

  const style = {
    '--kx': gk.x,
    '--ky': gk.y,
    '--kw': gk.width,
    '--kh': gk.height,
  } as CSSProperties;

  return (
    <div
      className={cls.join(' ')}
      style={style}
      data-code={gk.code}
      data-finger={gk.finger}
      title={gk.label ?? gk.code}
    >
      {cap ? <CapLabels cap={cap} /> : <span className="rf-k-label">{gk.label ?? gk.code}</span>}
    </div>
  );
});

function CapLabels({ cap }: { cap: KeyCap }) {
  const layers = hasAnyLayer(cap);
  const main = cap.normal ?? '';
  if (layers.length === 0) {
    return <span className="rf-k-cap-n">{symbolFor(main)}</span>;
  }
  return (
    <>
      {cap.shift !== undefined && <span className="rf-k-cap-s">{symbolFor(cap.shift)}</span>}
      {cap.altGr !== undefined && <span className="rf-k-cap-g">{symbolFor(cap.altGr)}</span>}
      {cap.shiftAltGr !== undefined && <span className="rf-k-cap-sg">{symbolFor(cap.shiftAltGr)}</span>}
      <span className="rf-k-cap-n">{symbolFor(main)}</span>
    </>
  );
}
