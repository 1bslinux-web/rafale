// ArcadeGame.tsx — canvas-based Space Defense view.
// Engine: ArcadeEngine; input: the shared useSmartTypingInput (selected layout + dead keys).
// Visuals: HiDPI canvas + rAF loop (render.ts); readouts, menu, wave banner, upgrade choice,
// results and mini keyboard in the DOM. Behind the menu a second engine plays itself.
// Feel: hit-stop, bullets, rings, shards, floating scores and synthesized sound (sfx.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { ArcadeEngine, resolveCharacter } from '@rafale/core';
import type {
  ArcadeDifficulty,
  ArcadeGameMode,
  ArcadeStatus,
  ArcadeUpgradeId,
  ArcadeVariant,
  KeyInput,
  LogicalLayout,
  ArcadeSnapshot,
} from '@rafale/core';
import type { PhysicalGeometry } from '../keyboards/types';
import type { ComboSteps } from '../keyboards/useKeyboardEngine';
import { useSmartTypingInput } from '../keyboards/useSmartTypingInput';
import { colon, identityTranslator, msg, type Translator } from '../i18n/i18n';
import type { SpeedUnit } from '../settings';
import { formatScore, formatSpeed, speedUnitLabel } from '../utils/format';
import { useReducedMotion } from '../utils/useReducedMotion';
import { createKeyGrace, isResultKey } from '../hooks/keyGrace';
import { useCapsLock } from '../hooks/useCapsLock';
import { CapsLockBadge } from '../components/CapsLockBadge';
import { Button } from '../components/ui/Button';
import { StarRating } from '../components/ui/StarRating';
import { Icon } from '../components/ui/Icon';
import type { IconName } from '../components/ui/Icon';
import { Kbd } from '../components/ui/Kbd';
import { SmartKeyboard } from '../components/SmartKeyboard';
import { ArcadeHint } from './ArcadeHint';
import { createArcadeDemo } from './demo';
import { ParticleField } from './particles';
import {
  ARCADE_PALETTE,
  TURRET_X,
  createStarfield,
  muzzlePoint,
  powerColor,
  readArcadePalette,
  renderArcadeScene,
  turretAngleTo,
  variantColor,
} from './render';
import type { ArcadePalette, ArcFx, BulletFx, FloatTextFx, LaserFx, RingFx, ShockwaveFx } from './render';
import { createArcadeSfx } from './sfx';
import { useArcadeLoop } from './useArcadeLoop';

export interface ArcadeGameProps {
  words: readonly string[];
  symbolWaves?: boolean;
  hints?: boolean;
  maxWaves?: number;
  seed?: number;
  difficulty?: ArcadeDifficulty;
  gameMode?: ArcadeGameMode;
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  speedUnit?: SpeedUnit;
  t?: Translator;
  autoFocusOnMount?: boolean;
  /** App volume (0..1) and mute state. */
  volume?: number;
  muted?: boolean;
  onToggleMute?: () => void;
  /** Stored best score for this mode and difficulty. */
  bestScore?: number;
  /** Final score when the game ends (victory or defeat); the parent stores it. */
  onGameEnd?: (score: number, snapshot: ArcadeSnapshot) => void;
  /** True while a modal dialog is open: pauses an active game. */
  blocked?: boolean;
  /** Setting controls shown on the start screen. */
  menu?: ReactNode;
}

interface FxState {
  shake: number;
  flash: number;
  shockwave: ShockwaveFx | null;
  lasers: LaserFx[];
  bullets: BulletFx[];
  rings: RingFx[];
  texts: FloatTextFx[];
  arcs: ArcFx[];
  hits: Map<number, number>;
  jitter: Map<number, number>;
  hitStop: number;
  turretAngle: number;
  /** Wind strength (0..1), eased towards the combo multiplier, and the distance it has carried the stars. */
  wind: number;
  scroll: number;
  /** Last multiplier shown, so a step up can be announced. */
  multiplier: number;
}

interface BannerState {
  key: number;
  wave: number;
  boss: boolean;
  intro: ArcadeVariant | null;
}

/** Hit-stop (ms): a short freeze on a kill for impact. */
export const ARCADE_HIT_STOP_MS = 45;
const BANNER_MS = 1800;
/** Height kept free for the readouts above the arena (CSS px). */
const HUD_HEIGHT = 68;
/** The menu sits on the left, so the arena behind it moves right by this share of the width. */
const MENU_PAN = 0.24;

const VARIANT_LABEL: Readonly<Record<ArcadeVariant, string>> = {
  drone: msg('Drone'),
  scout: msg('Scout'),
  zigzag: msg('Zigzag'),
  tank: msg('Tank'),
  splitter: msg('Splitter'),
  boss: msg('Boss'),
  powerup: msg('Power-up'),
};

function emptyFx(): FxState {
  return {
    shake: 0,
    flash: 0,
    shockwave: null,
    lasers: [],
    bullets: [],
    rings: [],
    texts: [],
    arcs: [],
    hits: new Map(),
    jitter: new Map(),
    hitStop: 0,
    turretAngle: 0,
    wind: 0,
    scroll: 0,
    multiplier: 1,
  };
}

const UPGRADES: Readonly<Record<ArcadeUpgradeId, { icon: IconName; name: string; text: string }>> = {
  armor: { icon: 'shield', name: msg('Extra shield'), text: msg('One more shield, already charged.') },
  repair: { icon: 'restart', name: msg('Repairs'), text: msg('Restores every lost shield.') },
  recoil: { icon: 'target', name: msg('Heavy rounds'), text: msg('Every hit pushes the target further back.') },
  capacitor: { icon: 'battery', name: msg('Capacitor'), text: msg('Each kill charges the EMP faster.') },
  relay: { icon: 'bolt', name: msg('Arc relay'), text: msg('A flawless kill also types the start of the nearest word.') },
  steady: { icon: 'check', name: msg('Steady hands'), text: msg('A wrong key halves your combo instead of ending it.') },
  stretch: { icon: 'stopwatch', name: msg('Time stretch'), text: msg('Slow motion lasts three seconds longer.') },
  lucky: { icon: 'star', name: msg('Lucky star'), text: msg('Power-ups need one flawless kill less.') },
  bounty: { icon: 'trophy', name: msg('Bounty'), text: msg('Flawless kills pay more.') },
};

function Stats({ items }: { items: readonly [string, ReactNode][] }) {
  return (
    <dl className="rf-arcade-stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <dd>{value}</dd>
          <dt>{label}</dt>
        </div>
      ))}
    </dl>
  );
}

/** Small filled and empty marks for a count. */
function Pips({ value, total, className }: { value: number; total: number; className?: string }) {
  return (
    <span className={`rf-arcade-pips${className ? ` ${className}` : ''}`} aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < value ? 'is-on' : ''} />
      ))}
    </span>
  );
}

function decayMap(map: Map<number, number>, amount: number): void {
  for (const [id, v] of map) {
    const next = v - amount;
    if (next <= 0) map.delete(id);
    else map.set(id, next);
  }
}

function compactInPlace<T>(items: T[], keep: (item: T) => boolean): void {
  let write = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i]!;
    if (keep(item)) items[write++] = item;
  }
  items.length = write;
}

export function ArcadeGame({
  words,
  symbolWaves = false,
  hints = true,
  maxWaves = 5,
  seed,
  difficulty = 'normal',
  gameMode = 'campaign',
  layout,
  geometry,
  speedUnit = 'wpm',
  t = identityTranslator,
  autoFocusOnMount = true,
  volume = 0.7,
  muted = false,
  onToggleMute,
  bestScore = 0,
  onGameEnd,
  blocked = false,
  menu,
}: ArcadeGameProps) {
  const engine = useMemo(
    () =>
      new ArcadeEngine(
        { words },
        { symbolWaves, maxWaves, difficulty, mode: gameMode, ...(seed !== undefined ? { seed } : {}) },
      ),
    [words, symbolWaves, maxWaves, difficulty, gameMode, seed],
  );
  const [snapshot, setSnapshot] = useState(() => engine.snapshot());
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [record, setRecord] = useState(false);
  /** Highlighted upgrade (arrow keys; Enter takes it). */
  const [offerIndex, setOfferIndex] = useState(0);
  const pausedRef = useRef(false);
  const reducedMotion = useReducedMotion();
  const capsLock = useCapsLock();
  const unitLabel = speedUnitLabel(speedUnit);
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const stars = useMemo(() => createStarfield(120, 7), []);
  const paletteRef = useRef<ArcadePalette>({ ...ARCADE_PALETTE });
  const demo = useMemo(() => createArcadeDemo(words, symbolWaves), [words, symbolWaves]);
  /** Current sideways shift of the arena, as a share of the width (eases to 0 when a game starts). */
  const panRef = useRef(MENU_PAN);
  const particlesRef = useRef<ParticleField | null>(null);
  if (particlesRef.current === null) particlesRef.current = new ParticleField(11);
  const fxRef = useRef<FxState>(emptyFx());
  const sfxRef = useRef<ReturnType<typeof createArcadeSfx> | null>(null);
  if (sfxRef.current === null) sfxRef.current = createArcadeSfx({ volume, muted });
  const onGameEndRef = useRef(onGameEnd);
  onGameEndRef.current = onGameEnd;
  const tRef = useRef(t);
  tRef.current = t;
  const bestAtStartRef = useRef(bestScore);
  const gamesRef = useRef(0);
  const endGraceRef = useRef(createKeyGrace());
  const hudAccRef = useRef(0);
  const lastStatusRef = useRef<ArcadeStatus>(engine.currentStatus);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      sfxRef.current?.dispose();
      if (bannerTimerRef.current !== null) clearTimeout(bannerTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    sfxRef.current?.setVolume(volume);
    sfxRef.current?.setMuted(muted);
  }, [volume, muted]);

  // The palette is read from CSS tokens (the mode accent comes from .rf-app[data-mode]) and
  // refreshed live when the document theme changes.
  useEffect(() => {
    const sync = () => {
      paletteRef.current = readArcadePalette(canvasRef.current);
    };
    sync();
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  const setPausedState = useCallback((value: boolean) => {
    pausedRef.current = value;
    setPaused(value);
  }, []);

  // Pause automatically while a modal dialog is open.
  useEffect(() => {
    if (blocked && engine.currentStatus === 'playing') setPausedState(true);
  }, [blocked, engine, setPausedState]);

  // The game pauses when the window loses focus or the tab is hidden; the player resumes it.
  useEffect(() => {
    const pause = () => {
      if (engine.currentStatus !== 'playing') return;
      setPausedState(true);
    };
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine, setPausedState]);

  const refocus = useCallback(() => {
    requestAnimationFrame(() => rootRef.current?.focus());
  }, []);

  const resetVisuals = useCallback(() => {
    particlesRef.current?.clear();
    fxRef.current = emptyFx();
    setBanner(null);
  }, []);

  // Reset the visual state when the engine changes (language, options, difficulty).
  useEffect(() => {
    setSnapshot(engine.snapshot());
    lastStatusRef.current = engine.currentStatus;
    gamesRef.current = 0;
    resetVisuals();
    setRecord(false);
  }, [engine, resetVisuals]);

  // Resize the canvas for HiDPI and cache the 2D context.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    ctxRef.current = canvas.getContext('2d');
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const w = Math.max(0, Math.round(rect.width));
      const h = Math.max(0, Math.round(rect.height));
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      sizeRef.current = { w, h, dpr };
    };
    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      ctxRef.current = null;
    };
  }, []);

  // The rAF loop stops as soon as the game leaves 'playing', so an input that ends a wave or the
  // game runs one last frame here: it drains the final events (record, summary, sounds).
  const frameRef = useRef<(dtMs: number, nowMs: number) => void>(() => {});
  const syncAfterInput = useCallback(() => {
    if (engine.currentStatus === 'playing') setSnapshot(engine.snapshot());
    else frameRef.current(0, performance.now());
  }, [engine]);

  const handleInput = useCallback(
    (input: KeyInput) => {
      if (input.kind !== 'char') return;
      const ch = input.char;
      if (ch === undefined || ch.length !== 1) return;
      engine.pressChar(ch);
      // Typing an upgrade word: only the letters change, there is no frame to settle.
      if (engine.currentStatus === 'wave-clear' && lastStatusRef.current === 'wave-clear') setSnapshot(engine.snapshot());
      else syncAfterInput();
    },
    [engine, syncAfterInput],
  );
  const smartInput = useSmartTypingInput({ layout, onKey: handleInput });

  const startGame = useCallback(() => {
    smartInput.reset();
    resetVisuals();
    setRecord(false);
    setPausedState(false);
    bestAtStartRef.current = bestScore;
    // The first game uses the config seed (deterministic in tests), later ones a new seed.
    if (gamesRef.current === 0) engine.start();
    else engine.restart();
    gamesRef.current++;
    lastStatusRef.current = engine.currentStatus;
    setSnapshot(engine.snapshot());
    refocus();
  }, [bestScore, engine, refocus, resetVisuals, setPausedState, smartInput]);

  const nextWave = useCallback(
    (offer: number | null) => {
      if (!(offer === null ? engine.advanceWave() : engine.pickUpgrade(offer))) return;
      setSnapshot(engine.snapshot());
      refocus();
    },
    [engine, refocus],
  );

  const goMenu = useCallback(() => {
    smartInput.reset();
    engine.reset();
    resetVisuals();
    setPausedState(false);
    lastStatusRef.current = engine.currentStatus;
    setSnapshot(engine.snapshot());
    refocus();
  }, [engine, refocus, resetVisuals, setPausedState, smartInput]);

  const resume = useCallback(() => {
    setPausedState(false);
    refocus();
  }, [refocus, setPausedState]);

  const fireEmp = useCallback(() => {
    if (!engine.triggerEmp()) return;
    syncAfterInput();
    refocus();
  }, [engine, refocus, syncAfterInput]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const fromControl =
      target !== e.currentTarget && target?.closest?.('button,select,input,textarea,a') != null;
    if (pausedRef.current) {
      if (e.key === 'Escape') {
        e.preventDefault();
        goMenu();
        return;
      }
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (fromControl && (e.key === 'Enter' || e.key === ' ' || e.key === 'Tab')) return;
      e.preventDefault();
      resume();
      return;
    }
    const status = engine.currentStatus;
    if (status === 'playing') {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPausedState(true);
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        fireEmp();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        smartInput.reset();
        if (engine.releaseLock()) syncAfterInput();
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        return;
      }
      if (smartInput.handleKeyDown(e)) e.preventDefault();
      return;
    }
    if (fromControl && (e.key === 'Enter' || e.key === ' ')) return;
    if (status === 'idle') {
      if (e.key === 'Enter' || (e.key === ' ' && !fromControl)) {
        e.preventDefault();
        startGame();
      }
      return;
    }
    if (status === 'wave-clear') {
      const offers = snapshot.offers.length;
      if (e.key === 'Enter') {
        e.preventDefault();
        nextWave(offers > 0 ? Math.min(offerIndex, offers - 1) : null);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        goMenu();
      } else if (offers > 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        setOfferIndex((i) => (i + (e.key === 'ArrowRight' ? 1 : offers - 1)) % offers);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        smartInput.reset();
        if (engine.releaseLock()) setSnapshot(engine.snapshot());
      } else if (offers > 0 && smartInput.handleKeyDown(e)) {
        e.preventDefault();
      }
      return;
    }
    // game-over / victory
    if (!endGraceRef.current.press() && isResultKey(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Enter' || e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startGame();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      goMenu();
    }
  };

  const focusUnlessControl = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button,select,input,textarea,a')) return;
    refocus();
  };

  const showBanner = useCallback((next: Omit<BannerState, 'key'>) => {
    if (bannerTimerRef.current !== null) clearTimeout(bannerTimerRef.current);
    setBanner({ ...next, key: Date.now() });
    bannerTimerRef.current = setTimeout(() => setBanner(null), BANNER_MS);
  }, []);

  // Main loop: advance the engine, turn events into effects and sounds, draw the canvas.
  const frame = useCallback(
    (dtMs: number, nowMs: number) => {
      if (pausedRef.current) return;
      const fx = fxRef.current;
      const still = reducedRef.current;
      const p = paletteRef.current;
      const tr = tRef.current;
      const particles = particlesRef.current!;
      // On the menu the demo plays: same effects, but silent and without shaking the view.
      const inMenu = engine.currentStatus === 'idle';
      const sfx = inMenu ? null : sfxRef.current;
      const calm = still || inMenu;

      if (inMenu) demo.update(dtMs);
      else if (fx.hitStop > 0) fx.hitStop = Math.max(0, fx.hitStop - dtMs);
      else engine.update(dtMs);

      const events = (inMenu ? demo.engine : engine).drainEvents();
      let statusChanged = false;
      const snap = (inMenu ? demo.engine : engine).snapshot();
      const combo = snap.combo;

      for (const ev of events) {
        switch (ev.type) {
          case 'wave-start':
            if (inMenu) break;
            showBanner({ wave: ev.wave, boss: ev.boss, intro: ev.intro });
            sfx?.play(ev.boss ? 'boss' : 'start');
            break;
          case 'lock':
          case 'char': {
            if (ev.type === 'lock') sfx?.play('lock');
            if (ev.type === 'char' && !ev.correct) break;
            if (ev.type === 'char') {
              sfx?.play('shot', { combo });
            }
            const m = muzzlePoint(turretAngleTo(ev.x, ev.y));
            fx.bullets.push({ x0: m.x, y0: m.y, x1: ev.x, y1: ev.y, t: 0, duration: 0.11 });
            fx.hits.set(ev.enemyId, 1);
            break;
          }
          case 'wrong':
            if (ev.stray) {
              sfx?.play('stray');
            } else {
              sfx?.play('wrong');
              if (ev.enemyId !== null) fx.jitter.set(ev.enemyId, 1);
              if (!calm) fx.shake = Math.max(fx.shake, 2);
            }
            break;
          case 'release':
            sfx?.play('stray');
            break;
          case 'relay':
            fx.arcs.push({ x0: ev.fromX, y0: ev.fromY, x1: ev.x, y1: ev.y, life: 0.3, maxLife: 0.3 });
            fx.hits.set(ev.enemyId, 1);
            sfx?.play('relay');
            break;
          case 'upgrade':
            sfx?.play('power');
            break;
          case 'kill': {
            const color = ev.source === 'emp' ? p.accent : variantColor(p, ev.variant);
            if (ev.source === 'type') {
              particles.burst(ev.x, ev.y, color, 16, 190, 0.6);
              particles.sparks(ev.x, ev.y, p.text, 10);
              fx.lasers.push({ x: ev.x, y: ev.y, life: 0.14, maxLife: 0.14 });
              if (!calm) fx.hitStop = ARCADE_HIT_STOP_MS;
              if (!calm) fx.shake = Math.max(fx.shake, ev.variant === 'boss' ? 10 : 3);
            } else {
              particles.burst(ev.x, ev.y, color, 10, 160, 0.5);
            }
            fx.rings.push({
              x: ev.x,
              y: ev.y,
              radius: 6,
              maxRadius: ev.variant === 'boss' ? 140 : 48,
              life: 0.45,
              maxLife: 0.45,
              color,
              width: 3,
            });
            fx.texts.push({
              x: ev.x,
              y: Math.max(56, ev.y - 14), // below the readouts
              text: `+${ev.scoreGained}`,
              color: p.text,
              life: 0.9,
              maxLife: 0.9,
              size: ev.variant === 'boss' ? 34 : ev.perfect ? 23 : 18,
            });
            if (ev.close) {
              fx.texts.push({ x: ev.x, y: ev.y - 42, text: tr('Close call!'), color: p.err, life: 1, maxLife: 1, size: 18 });
            }
            sfx?.play(ev.source === 'emp' ? 'emp' : 'kill', { combo: ev.combo });
            break;
          }
          case 'segment':
            particles.burst(ev.x, ev.y, p.boss, 12, 170, 0.5);
            fx.rings.push({ x: ev.x, y: ev.y, radius: 20, maxRadius: 96, life: 0.4, maxLife: 0.4, color: p.boss, width: 3 });
            if (ev.scoreGained > 0) {
              fx.texts.push({ x: ev.x, y: ev.y - 30, text: `+${ev.scoreGained}`, color: p.text, life: 0.8, maxLife: 0.8, size: 22 });
            }
            if (!calm) fx.shake = Math.max(fx.shake, 4);
            sfx?.play('segment');
            break;
          case 'split':
            particles.sparks(ev.x, ev.y, p.splitter, 12);
            break;
          case 'powerup-spawn':
            break;
          case 'powerup': {
            const color = powerColor(p, ev.power);
            const label = ev.power === 'slow' ? tr('Slow motion') : ev.power === 'shield' ? tr('Shield +1') : tr('EMP charged');
            particles.sparks(ev.x, ev.y, color, 16, 260);
            fx.rings.push({ x: ev.x, y: ev.y, radius: 10, maxRadius: 80, life: 0.5, maxLife: 0.5, color, width: 3 });
            fx.texts.push({ x: ev.x, y: Math.max(56, ev.y - 16), text: label, color, life: 1.3, maxLife: 1.3, size: 22 });
            sfx?.play('power');
            break;
          }
          case 'breach':
            fx.flash = 1;
            if (!calm) fx.shake = Math.max(fx.shake, ev.variant === 'boss' ? 14 : 9);
            particles.burst(ev.x, 520, p.err, 18, 220, 0.6);
            sfx?.play('breach');
            break;
          case 'emp':
            fx.shockwave = { radius: 10, alpha: 1 };
            if (!calm) fx.shake = Math.max(fx.shake, 10);
            break;
          case 'wave-clear':
            sfx?.play('wave');
            statusChanged = true;
            break;
          case 'victory':
          case 'game-over': {
            sfx?.play(ev.type === 'victory' ? 'victory' : 'gameover');
            if (ev.type === 'game-over' && !calm) fx.shake = Math.max(fx.shake, 12);
            const score = ev.type === 'victory' ? ev.summary.score : ev.score;
            setRecord(score > 0 && score > bestAtStartRef.current);
            onGameEndRef.current?.(score, snap);
            statusChanged = true;
            break;
          }
        }
      }

      const dtSec = dtMs / 1000;
      particles.update(dtMs);
      fx.flash = Math.max(0, fx.flash - dtSec * 1.8);
      fx.shake = fx.shake > 0 ? Math.max(0, fx.shake - dtSec * 26) : 0;
      if (fx.shockwave !== null) {
        fx.shockwave.radius += 760 * dtSec;
        fx.shockwave.alpha -= dtSec * 1.5;
        if (fx.shockwave.alpha <= 0) fx.shockwave = null;
      }
      if (snap.multiplier > fx.multiplier && !inMenu) {
        fx.texts.push({ x: TURRET_X, y: 440, text: `×${snap.multiplier}`, color: p.accent, life: 1.1, maxLife: 1.1, size: 44 });
        sfx?.play('combo', { combo });
      }
      fx.multiplier = snap.multiplier;
      // The combo raises the wind: it builds quickly, dies down slowly.
      const windTarget = snap.status === 'playing' ? (snap.multiplier - 1) / 4 : 0;
      fx.wind += (windTarget - fx.wind) * Math.min(1, dtSec * (windTarget > fx.wind ? 2.4 : 1.2));
      fx.scroll += dtSec * (1 + fx.wind * 6) * (snap.slowMs > 0 ? 0.35 : 1);
      const panTarget = inMenu ? MENU_PAN : 0;
      panRef.current += (panTarget - panRef.current) * Math.min(1, dtSec * 5);
      compactInPlace(fx.arcs, (arc) => (arc.life -= dtSec) > 0);
      compactInPlace(fx.lasers, (laser) => (laser.life -= dtSec) > 0);
      compactInPlace(fx.bullets, (b) => (b.t += dtSec) < b.duration);
      compactInPlace(fx.rings, (r) => (r.life -= dtSec) > 0);
      compactInPlace(fx.texts, (tx) => (tx.life -= dtSec) > 0);
      decayMap(fx.hits, dtSec * 6);
      decayMap(fx.jitter, dtSec * 4);

      const locked = snap.lockedEnemyId !== null ? snap.enemies.find((e) => e.id === snap.lockedEnemyId) : undefined;
      const targetAngle = locked !== undefined ? turretAngleTo(locked.x, locked.y) : 0;
      fx.turretAngle = still ? targetAngle : fx.turretAngle + (targetAngle - fx.turretAngle) * Math.min(1, dtSec * 16);

      const ctx = ctxRef.current;
      if (ctx !== null) {
        const { w, h, dpr } = sizeRef.current;
        if (w > 4 && h > 4) {
          renderArcadeScene(ctx, {
            snapshot: snap,
            palette: p,
            particles: particles.particles,
            stars,
            timeMs: nowMs,
            width: w,
            height: h,
            dpr,
            shake: fx.shake,
            flash: fx.flash,
            shockwave: fx.shockwave,
            lasers: fx.lasers,
            bullets: fx.bullets,
            rings: fx.rings,
            texts: fx.texts,
            hits: fx.hits,
            jitter: fx.jitter,
            arcs: fx.arcs,
            turretAngle: fx.turretAngle,
            intensity: fx.wind,
            scroll: fx.scroll,
            insetTop: HUD_HEIGHT,
            panX: Math.round(panRef.current * w),
            reducedMotion: still,
          });
        }
      }

      if (inMenu) return;
      hudAccRef.current += dtMs;
      const status = snap.status;
      if ((status === 'playing' && hudAccRef.current >= 90) || status !== lastStatusRef.current || statusChanged) {
        hudAccRef.current = 0;
        lastStatusRef.current = status;
        setSnapshot(snap);
      }
    },
    [demo, engine, showBanner, stars],
  );

  // The end screen can open in the middle of a word: its shortcuts wait until typing has stopped.
  useEffect(() => {
    if (snapshot.status === 'victory' || snapshot.status === 'game-over') endGraceRef.current.restart();
  }, [snapshot.status]);

  // The first upgrade is highlighted whenever a new choice opens.
  useEffect(() => {
    if (snapshot.status === 'wave-clear') setOfferIndex(0);
  }, [snapshot.status]);

  // The scene stays alive behind the menu, the upgrade choice and the results.
  const loopActive = !paused && (snapshot.status === 'playing' || !reducedMotion);
  frameRef.current = frame;
  useArcadeLoop(frame, loopActive);

  // Paint a static frame when the rAF loop is idle (paused, end screens, reduced motion).
  useEffect(() => {
    if (loopActive) return;
    const ctx = ctxRef.current;
    if (ctx === null) return;
    const { w, h, dpr } = sizeRef.current;
    if (w <= 4 || h <= 4) return;
    if (snapshot.status !== 'playing') {
      // A still picture of a finished game or of the menu: nothing may hang in mid-air.
      fxRef.current = emptyFx();
      particlesRef.current?.clear();
    }
    const fx = fxRef.current;
    const inMenu = snapshot.status === 'idle';
    renderArcadeScene(ctx, {
      snapshot: inMenu ? demo.still() : snapshot,
      palette: paletteRef.current,
      particles: particlesRef.current!.particles,
      stars,
      timeMs: 0,
      width: w,
      height: h,
      dpr,
      shake: 0,
      flash: fx.flash,
      shockwave: fx.shockwave,
      lasers: fx.lasers,
      bullets: fx.bullets,
      rings: fx.rings,
      texts: fx.texts,
      hits: fx.hits,
      jitter: fx.jitter,
      arcs: fx.arcs,
      turretAngle: fx.turretAngle,
      intensity: fx.wind,
      scroll: fx.scroll,
      insetTop: HUD_HEIGHT,
      panX: inMenu ? Math.round(MENU_PAN * w) : 0,
      reducedMotion,
    });
  }, [demo, loopActive, snapshot, stars, reducedMotion]);

  const skipInitialFocus = useRef(autoFocusOnMount === false);
  useEffect(() => {
    if (skipInitialFocus.current) {
      skipInitialFocus.current = false;
      return;
    }
    refocus();
  }, [snapshot.status, refocus]);

  const expected = snapshot.expectedChar;
  const combo: ComboSteps | null = expected !== null ? resolveCharacter(layout, expected) : null;
  let activeStep = 0;
  if (smartInput.pendingDead !== null && combo !== null && combo.length > 1) {
    const first = combo[0];
    if (first !== undefined && 'dead' in first && first.dead === smartInput.pendingDead) activeStep = 1;
  }
  const empPct = Math.round((snapshot.empCharge / snapshot.empMax) * 100);
  const empReady = snapshot.empCharge >= snapshot.empMax && snapshot.status === 'playing';
  const summary = snapshot.lastSummary;
  const campaign = snapshot.config.mode === 'campaign';
  const dockMessage =
    snapshot.lockedEnemyId !== null
      ? t('Backspace lets go of the target')
      : t('Type the first character to lock on');
  const ended = snapshot.status === 'game-over' || snapshot.status === 'victory';
  const shownBest = Math.max(bestScore, ended ? snapshot.score : 0);

  const bannerSub =
    banner === null
      ? ''
      : banner.boss
        ? t('Boss incoming!')
        : banner.intro !== null
          ? `${t('New enemy')}${colon(t)}${t(VARIANT_LABEL[banner.intro])}`
          : banner.wave === 1
            ? t('Get ready')
            : '';

  const liveMessage =
    snapshot.status === 'game-over'
      ? `${t('Game over')}, ${t('Score')} ${snapshot.score}`
      : snapshot.status === 'victory'
        ? `${t('Victory')}, ${t('Score')} ${snapshot.score}`
        : snapshot.status === 'wave-clear'
          ? t('Wave cleared')
          : banner !== null
            ? `${t('Wave')} ${banner.wave}${bannerSub ? `, ${bannerSub}` : ''}`
            : '';

  const endScreen = (title: string) => (
    <div className="rf-arcade-overlay rf-arcade-end" role="dialog" aria-label={title}>
      <h2 className="rf-arcade-title">{title}</h2>
      {snapshot.status === 'victory' && summary !== null && (
        <StarRating stars={summary.stars} label={`${summary.stars}/3`} size={26} />
      )}
      <p className="rf-arcade-final">
        <b>{formatScore(snapshot.score)}</b>
        <span className={record ? 'is-record' : ''}>
          {record ? t('New record!') : `${t('Best')} ${formatScore(shownBest)}`}
        </span>
      </p>
      <Stats
        items={[
          [t('Wave'), snapshot.wave],
          [t('Kills'), snapshot.kills],
          [t('Best combo'), snapshot.bestCombo],
          [t('Accuracy'), `${snapshot.accuracy.toFixed(0)}%`],
          [unitLabel, formatSpeed(snapshot.wpm, speedUnit)],
        ]}
      />
      <div className="rf-arcade-actions">
        <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={startGame}>
          {t('Play again')}
        </Button>
        <Button variant="ghost" kbd="Esc" onClick={goMenu}>
          {t('Menu')}
        </Button>
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="rf-arcade"
      data-status={snapshot.status}
      tabIndex={0}
      aria-label={t('Arcade space defense')}
      onKeyDown={handleKeyDown}
      onMouseDown={focusUnlessControl}
    >
      <div className="rf-arcade-canvas-wrap">
        <canvas ref={canvasRef} className="rf-arcade-canvas" />
        <div className="rf-sr-only" aria-live="polite">
          {liveMessage}
        </div>

        <div className="rf-arcade-hud">
          {snapshot.status !== 'idle' && (
            <>
              <div className="rf-arcade-hud-side">
                <div className="rf-arcade-hud-item">
                  <span>{t('Wave')}</span>
                  <b>
                    {snapshot.wave}
                    {campaign ? `/${snapshot.maxWaves}` : ''}
                  </b>
                </div>
                <div className={`rf-arcade-hud-item rf-arcade-hud-combo${snapshot.multiplier > 1 ? ' is-hot' : ''}`}>
                  <span>{t('Combo')}</span>
                  <b>×{snapshot.multiplier}</b>
                  <Pips value={snapshot.multiplier >= 5 ? 3 : snapshot.combo % 3} total={3} />
                </div>
                <div className="rf-arcade-hud-item" title={t('Flawless kills in a row earn a power-up')}>
                  <span>{t('Flawless')}</span>
                  <Pips value={snapshot.perfectStreak} total={snapshot.perfectNeeded} />
                </div>
              </div>
              <div className="rf-arcade-hud-score">
                <span className="rf-sr-only">{t('Score')}</span>
                <b>{formatScore(snapshot.score)}</b>
                {shownBest > 0 && (
                  <span>
                    {t('Best')} {formatScore(shownBest)}
                  </span>
                )}
              </div>
            </>
          )}
          <div className="rf-arcade-hud-side rf-arcade-hud-end">
            {snapshot.status !== 'idle' && (
              <>
                <div
                  className={`rf-arcade-hud-item${snapshot.lives <= 1 ? ' is-low' : ''}`}
                  role="img"
                  aria-label={`${t('Shields')} ${snapshot.lives}/${snapshot.maxLives}`}
                >
                  <span>{t('Shields')}</span>
                  <Pips value={snapshot.lives} total={snapshot.maxLives} className="rf-arcade-lives" />
                </div>
                <button
                  type="button"
                  className={`rf-arcade-emp${empReady ? ' is-ready' : ''}`}
                  disabled={!empReady}
                  onClick={fireEmp}
                  aria-label={t('Fire EMP')}
                  title={`${t('Fire EMP')} (Tab)`}
                >
                  EMP
                  {empReady ? (
                    <Kbd aria-hidden="true">Tab</Kbd>
                  ) : (
                    <i aria-hidden="true">
                      <i style={{ transform: `scaleX(${empPct / 100})` }} />
                    </i>
                  )}
                </button>
              </>
            )}
            {onToggleMute !== undefined && (
              <button
                type="button"
                className={`rf-btn rf-btn-icon rf-arcade-mute${muted ? ' is-muted' : ''}`}
                aria-pressed={muted}
                aria-label={muted ? t('Unmute') : t('Mute')}
                title={muted ? t('Unmute') : t('Mute')}
                onClick={() => {
                  onToggleMute();
                  refocus();
                }}
              >
                <Icon name={muted ? 'volumeOff' : 'volume'} size={18} />
              </button>
            )}
          </div>
        </div>

        {banner !== null && snapshot.status === 'playing' && !paused && (
          <div key={banner.key} className={`rf-arcade-banner${banner.boss ? ' is-boss' : ''}`} aria-hidden="true">
            <b>
              {t('Wave')} {banner.wave}
            </b>
            {bannerSub && <span>{bannerSub}</span>}
          </div>
        )}

        {snapshot.status === 'playing' && paused && (
          <div className="rf-arcade-overlay" role="dialog" aria-label={t('Paused')}>
            <h2 className="rf-arcade-title">{t('Paused')}</h2>
            <p className="rf-arcade-help">{t('Paused — press any key to resume')}</p>
            <div className="rf-arcade-actions">
              <Button variant="primary" className="rf-btn-lg" onClick={resume}>
                {t('Resume')}
              </Button>
              <Button variant="ghost" kbd="Esc" onClick={goMenu}>
                {t('Menu')}
              </Button>
            </div>
          </div>
        )}

        {snapshot.status === 'idle' && (
          <div className="rf-arcade-overlay rf-arcade-start">
            <h2 className="rf-arcade-title">{t('Space Defense')}</h2>
            <p className="rf-arcade-help">
              {t('Every ship carries a word. Type its first letter to lock on, finish the word before it lands, and pick an upgrade after each wave.')}
            </p>
            {menu !== undefined && <div className="rf-arcade-menu">{menu}</div>}
            <div className="rf-arcade-actions">
              <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={startGame}>
                {t('Start')}
              </Button>
              {bestScore > 0 && (
                <p className="rf-arcade-best">
                  {t('Best score')} <b>{formatScore(bestScore)}</b>
                </p>
              )}
            </div>
          </div>
        )}

        {snapshot.status === 'wave-clear' && summary !== null && (
          <div className="rf-arcade-overlay rf-arcade-between" role="dialog" aria-label={t('Wave cleared')}>
            <div className="rf-arcade-between-head">
              <h2 className="rf-arcade-title">{t('Wave cleared')}</h2>
              <StarRating stars={summary.stars} label={`${summary.stars}/3`} size={26} />
            </div>
            <Stats
              items={[
                [unitLabel, formatSpeed(summary.wpm, speedUnit)],
                [t('Accuracy'), `${summary.accuracy.toFixed(0)}%`],
                [t('Kills'), summary.kills],
                [t('Score'), `+${formatScore(summary.scoreGained)}`],
                ...(summary.flawless ? [[t('Flawless defense'), `+${summary.bonus}`] as [string, ReactNode]] : []),
              ]}
            />
            {snapshot.offers.length > 0 && (
              <>
                <p className="rf-arcade-help">{t('Type a word to take its upgrade.')}</p>
                <div className="rf-arcade-offers">
                  {snapshot.offers.map((offer, i) => {
                    const upgrade = UPGRADES[offer.id];
                    return (
                      <button
                        key={offer.id}
                        type="button"
                        className={`rf-arcade-offer${i === offerIndex ? ' is-selected' : ''}${offer.typed > 0 ? ' is-typing' : ''}`}
                        onClick={() => nextWave(i)}
                      >
                        <span className="rf-arcade-offer-name">
                          <Icon name={upgrade.icon} size={20} />
                          {t(upgrade.name)}
                          {offer.level > 1 && offer.id !== 'repair' && <em>{offer.level}</em>}
                        </span>
                        <span className="rf-arcade-offer-text">{t(upgrade.text)}</span>
                        <span className="rf-arcade-offer-word">
                          <b>{offer.word.slice(0, offer.typed)}</b>
                          {offer.word.slice(offer.typed)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            <div className="rf-arcade-actions">
              {snapshot.offers.length === 0 && (
                <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={() => nextWave(null)}>
                  {t('Next wave')}
                </Button>
              )}
              <Button variant="ghost" kbd="Esc" onClick={goMenu}>
                {t('Menu')}
              </Button>
            </div>
          </div>
        )}
        {snapshot.status === 'victory' && endScreen(t('Victory'))}
        {snapshot.status === 'game-over' && endScreen(t('Game over'))}

        {snapshot.status === 'playing' && !paused && (
          <div className="rf-arcade-dock">
            <CapsLockBadge active={capsLock} t={t} />
            <ArcadeHint combo={combo} activeStep={activeStep} layout={layout} geometry={geometry} enabled={hints} message={dockMessage} t={t} />
            <button
              type="button"
              className="rf-btn rf-btn-ghost rf-arcade-kbd-toggle"
              aria-expanded={keyboardOpen}
              onClick={() => {
                setKeyboardOpen((v) => !v);
                refocus();
              }}
            >
              <Icon name="keyboard" size={18} />
              <span className="rf-btn-label">{t('Keyboard')}</span>
            </button>
          </div>
        )}
      </div>

      {keyboardOpen && snapshot.status !== 'idle' && (
        <div className="rf-arcade-minikbd">
          <SmartKeyboard
            layout={layout}
            geometry={geometry}
            combo={hints ? combo : null}
            activeStep={activeStep}
            compact
            showHands={false}
            t={t}
          />
        </div>
      )}
    </div>
  );
}
