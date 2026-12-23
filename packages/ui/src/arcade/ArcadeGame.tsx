// ArcadeGame.tsx — canvas-based Space Defense view.
// Engine: ArcadeEngine; input: the shared useSmartTypingInput (selected layout + dead keys).
// Visuals: HiDPI canvas + rAF loop (render.ts); HUD, menu, wave banner, summaries and mini keyboard in the DOM.
// Feel: hit-stop, bullets, rings, shards, floating scores and synthesized sound (sfx.ts).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from 'react';
import { ArcadeEngine, resolveCharacter } from '@rafale/core';
import type {
  ArcadeDifficulty,
  ArcadeGameMode,
  ArcadeStatus,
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
import { formatSpeed, speedUnitLabel } from '../utils/format';
import { useReducedMotion } from '../utils/useReducedMotion';
import { createKeyGrace, isResultKey } from '../hooks/keyGrace';
import { useCapsLock } from '../hooks/useCapsLock';
import { CapsLockBadge } from '../components/CapsLockBadge';
import { Button } from '../components/ui/Button';
import { StarRating } from '../components/ui/StarRating';
import { Icon } from '../components/ui/Icon';
import { ComboDock } from './ComboDock';
import { ParticleField } from './particles';
import {
  ARCADE_PALETTE,
  createStarfield,
  muzzlePoint,
  powerColor,
  readArcadePalette,
  renderArcadeScene,
  turretAngleTo,
  variantColor,
} from './render';
import type { ArcadePalette, BulletFx, FloatTextFx, LaserFx, RingFx, ShockwaveFx } from './render';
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
  hits: Map<number, number>;
  jitter: Map<number, number>;
  hitStop: number;
  turretAngle: number;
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
    hits: new Map(),
    jitter: new Map(),
    hitStop: 0,
    turretAngle: 0,
  };
}

function SummaryCards({ items }: { items: readonly [string, ReactNode][] }) {
  return (
    <div className="rf-arcade-summary">
      {items.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <b>{value}</b>
        </div>
      ))}
    </div>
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
  const pausedRef = useRef(false);
  const reducedMotion = useReducedMotion();
  const capsLock = useCapsLock();
  const unitLabel = speedUnitLabel(speedUnit).toUpperCase();
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const sizeRef = useRef({ w: 0, h: 0, dpr: 1 });
  const stars = useMemo(() => createStarfield(120, 7), []);
  const paletteRef = useRef<ArcadePalette>({ ...ARCADE_PALETTE });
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
      syncAfterInput();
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

  const nextWave = useCallback(() => {
    if (!engine.advanceWave()) return;
    setSnapshot(engine.snapshot());
    refocus();
  }, [engine, refocus]);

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
      if (e.key === 'Enter') {
        e.preventDefault();
        nextWave();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        goMenu();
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
      const sfx = sfxRef.current;
      const particles = particlesRef.current!;

      if (fx.hitStop > 0) fx.hitStop = Math.max(0, fx.hitStop - dtMs);
      else engine.update(dtMs);

      const events = engine.drainEvents();
      let statusChanged = false;
      const snap = engine.snapshot();
      const combo = snap.combo;

      for (const ev of events) {
        switch (ev.type) {
          case 'wave-start':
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
              if (!still) fx.shake = Math.max(fx.shake, 2);
            }
            break;
          case 'kill': {
            const color = ev.source === 'emp' ? p.amber : variantColor(p, ev.variant);
            if (ev.source === 'type') {
              particles.burst(ev.x, ev.y, color, 16, 190, 0.6);
              particles.sparks(ev.x, ev.y, p.text, 10);
              fx.lasers.push({ x: ev.x, y: ev.y, life: 0.14, maxLife: 0.14 });
              if (!still) fx.hitStop = ARCADE_HIT_STOP_MS;
              if (!still) fx.shake = Math.max(fx.shake, ev.variant === 'boss' ? 10 : 3);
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
              y: ev.y - 14,
              text: `+${ev.scoreGained}`,
              color: ev.perfect ? p.amber : p.text,
              life: 0.9,
              maxLife: 0.9,
              size: ev.variant === 'boss' ? 26 : 18,
            });
            if (ev.perfect) {
              fx.texts.push({ x: ev.x, y: ev.y + 12, text: tr('Perfect!'), color: p.amber, life: 0.8, maxLife: 0.8, size: 13 });
            }
            sfx?.play(ev.source === 'emp' ? 'emp' : 'kill', { combo: ev.combo });
            break;
          }
          case 'segment':
            particles.burst(ev.x, ev.y, p.boss, 12, 170, 0.5);
            fx.rings.push({ x: ev.x, y: ev.y, radius: 20, maxRadius: 96, life: 0.4, maxLife: 0.4, color: p.boss, width: 3 });
            if (ev.scoreGained > 0) {
              fx.texts.push({ x: ev.x, y: ev.y - 30, text: `+${ev.scoreGained}`, color: p.text, life: 0.8, maxLife: 0.8, size: 18 });
            }
            if (!still) fx.shake = Math.max(fx.shake, 4);
            sfx?.play('segment');
            break;
          case 'split':
            particles.sparks(ev.x, ev.y, p.splitter, 12);
            break;
          case 'powerup-spawn':
            fx.texts.push({ x: 500, y: 60, text: tr('Power-up!'), color: p.power, life: 1.1, maxLife: 1.1, size: 16 });
            break;
          case 'powerup': {
            const color = powerColor(p, ev.power);
            const label = ev.power === 'slow' ? tr('Slow motion') : ev.power === 'shield' ? tr('Shield +1') : tr('EMP charged');
            particles.sparks(ev.x, ev.y, color, 16, 260);
            fx.rings.push({ x: ev.x, y: ev.y, radius: 10, maxRadius: 80, life: 0.5, maxLife: 0.5, color, width: 3 });
            fx.texts.push({ x: ev.x, y: ev.y - 16, text: label, color, life: 1.1, maxLife: 1.1, size: 16 });
            sfx?.play('power');
            break;
          }
          case 'breach':
            fx.flash = 1;
            if (!still) fx.shake = Math.max(fx.shake, ev.variant === 'boss' ? 14 : 9);
            particles.burst(ev.x, 520, p.err, 18, 220, 0.6);
            sfx?.play('breach');
            break;
          case 'emp':
            fx.shockwave = { radius: 10, alpha: 1 };
            if (!still) fx.shake = Math.max(fx.shake, 10);
            break;
          case 'wave-clear':
            sfx?.play('wave');
            statusChanged = true;
            break;
          case 'victory':
          case 'game-over': {
            sfx?.play(ev.type === 'victory' ? 'victory' : 'gameover');
            if (ev.type === 'game-over' && !still) fx.shake = Math.max(fx.shake, 12);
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
            turretAngle: fx.turretAngle,
            attract: true,
            reducedMotion: still,
          });
        }
      }

      hudAccRef.current += dtMs;
      const status = snap.status;
      if ((status === 'playing' && hudAccRef.current >= 90) || status !== lastStatusRef.current || statusChanged) {
        hudAccRef.current = 0;
        lastStatusRef.current = status;
        setSnapshot(snap);
      }
    },
    [engine, showBanner, stars],
  );
  // The end screen can open in the middle of a word: its shortcuts wait until typing has stopped.
  useEffect(() => {
    if (snapshot.status === 'victory' || snapshot.status === 'game-over') endGraceRef.current.restart();
  }, [snapshot.status]);

  const loopActive = !paused && (snapshot.status === 'playing' || (snapshot.status === 'idle' && !reducedMotion));
  frameRef.current = frame;
  useArcadeLoop(frame, loopActive);

  // Paint a static frame when the rAF loop is idle (paused, end screens, reduced motion).
  useEffect(() => {
    if (loopActive) return;
    const ctx = ctxRef.current;
    if (ctx === null) return;
    const { w, h, dpr } = sizeRef.current;
    if (w <= 4 || h <= 4) return;
    const fx = fxRef.current;
    renderArcadeScene(ctx, {
      snapshot,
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
      turretAngle: fx.turretAngle,
      attract: true,
      reducedMotion,
    });
  }, [loopActive, snapshot, stars, reducedMotion]);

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
  const lockedWord =
    snapshot.lockedEnemyId !== null
      ? snapshot.enemies.find((e) => e.id === snapshot.lockedEnemyId)?.word ?? null
      : null;
  const dockMessage =
    lockedWord !== null
      ? `${t('Locked')}${colon(t)}${lockedWord}`
      : t('Type the first character to lock on');
  const shownBest = Math.max(bestScore, snapshot.status === 'game-over' || snapshot.status === 'victory' ? snapshot.score : 0);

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
      ? `${t('Game over')} · ${t('Score')} ${snapshot.score}`
      : snapshot.status === 'victory'
        ? `${t('Victory')} · ${t('Score')} ${snapshot.score}`
        : snapshot.status === 'wave-clear'
          ? t('Wave cleared')
          : banner !== null
            ? `${t('Wave')} ${banner.wave}${bannerSub ? ` · ${bannerSub}` : ''}`
            : '';

  const endActions = (
    <div className="rf-arcade-actions">
      <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={startGame}>
        {t('Play again')}
      </Button>
      <Button variant="ghost" kbd="Esc" onClick={goMenu}>
        {t('Menu')}
      </Button>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className="rf-arcade"
      tabIndex={0}
      aria-label={t('Arcade space defense')}
      onKeyDown={handleKeyDown}
      onMouseDown={focusUnlessControl}
    >
      <div className="rf-arcade-hud">
        <div className="rf-arcade-hud-item">
          <span>{t('Wave')}</span>
          <b>
            {snapshot.wave}
            {campaign ? `/${snapshot.maxWaves}` : ''}
          </b>
        </div>
        <div className="rf-arcade-hud-item rf-arcade-hud-score">
          <span>{t('Score')}</span>
          <b>{snapshot.score}</b>
        </div>
        <div className="rf-arcade-hud-item">
          <span>{t('Best')}</span>
          <b className="rf-arcade-hud-best-value">{shownBest}</b>
        </div>
        <div className="rf-arcade-lives" aria-label={`${t('Integrity')} ${snapshot.lives}/${snapshot.maxLives}`}>
          {Array.from({ length: snapshot.maxLives }).map((_, i) => (
            <i key={i} className={i < snapshot.lives ? 'is-on' : ''} />
          ))}
        </div>
        <div className="rf-arcade-hud-item">
          <span>{t('Combo')}</span>
          <b>
            x{snapshot.multiplier} <em>{snapshot.combo}</em>
          </b>
        </div>
        <div className="rf-arcade-hud-item">
          <span>{t('Accuracy')}</span>
          <b>{snapshot.accuracy.toFixed(0)}%</b>
        </div>
        <div className="rf-arcade-hud-item">
          <span>{unitLabel}</span>
          <b>{formatSpeed(snapshot.wpm, speedUnit)}</b>
        </div>
        <div className="rf-arcade-badges">
          <CapsLockBadge active={capsLock} t={t} />
          {snapshot.slowMs > 0 && <span className="rf-arcade-badge">{t('Slow motion')}</span>}
          {snapshot.status === 'playing' && snapshot.perfectStreak > 0 && (
            <span className="rf-arcade-badge is-streak" title={t('Perfect streak')}>
              <Icon name="star" size={11} /> {snapshot.perfectStreak}/4
            </span>
          )}
        </div>
        <button
          type="button"
          className={`rf-arcade-emp${empReady ? ' is-ready' : ''}`}
          style={{ ['--emp' as string]: `${empPct}%` }}
          disabled={!empReady}
          onClick={fireEmp}
          aria-label={t('Fire EMP')}
          title={`${t('Fire EMP')} (Tab)`}
        >
          EMP {empPct}%
        </button>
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
            <Icon name={muted ? 'volumeOff' : 'volume'} size={16} />
          </button>
        )}
      </div>

      <div className="rf-arcade-canvas-wrap">
        <canvas ref={canvasRef} className="rf-arcade-canvas" />
        <div className="rf-sr-only" aria-live="polite">
          {liveMessage}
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
            <span className="rf-arcade-kicker">
              {t('Wave')} {snapshot.wave}
            </span>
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
            <span className="rf-arcade-kicker">{t('Arcade mode')}</span>
            <h2 className="rf-arcade-title">{t('Space Defense')}</h2>
            {bestScore > 0 && (
              <p className="rf-arcade-best">
                {t('Best score')}{colon(t)}<b>{bestScore}</b>
              </p>
            )}
            {menu !== undefined && <div className="rf-arcade-menu">{menu}</div>}
            <p className="rf-arcade-help">
              {t('Type the first letter of a target to lock on and finish the word before it reaches the base. Tab fires the EMP, Esc pauses.')}
            </p>
            <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={startGame}>
              {t('Start')}
            </Button>
          </div>
        )}
        {snapshot.status === 'wave-clear' && summary !== null && (
          <div className="rf-arcade-overlay" role="dialog" aria-label={t('Wave cleared')}>
            <span className="rf-arcade-kicker">
              {t('Wave')} {summary.wave}
            </span>
            <h2 className="rf-arcade-title">{t('Wave cleared')}</h2>
            <StarRating stars={summary.stars} label={`${summary.stars}/3`} />
            {summary.flawless && (
              <p className="rf-arcade-bonus">
                {t('Flawless defense')} +{summary.bonus}
              </p>
            )}
            <SummaryCards
              items={[
                [unitLabel, formatSpeed(summary.wpm, speedUnit)],
                [t('Accuracy'), `${summary.accuracy.toFixed(0)}%`],
                [t('Kills'), summary.kills],
                [t('Score'), summary.score],
              ]}
            />
            <div className="rf-arcade-actions">
              <Button variant="primary" className="rf-btn-lg" kbd="Enter" onClick={nextWave}>
                {t('Next wave')}
              </Button>
              <Button variant="ghost" kbd="Esc" onClick={goMenu}>
                {t('Menu')}
              </Button>
            </div>
          </div>
        )}
        {snapshot.status === 'victory' && (
          <div className="rf-arcade-overlay" role="dialog" aria-label={t('Victory')}>
            <span className="rf-arcade-kicker">{t('Campaign complete')}</span>
            <h2 className="rf-arcade-title">{t('Victory')}</h2>
            {record && <span className="rf-arcade-record">{t('New record!')}</span>}
            {summary !== null && <StarRating stars={summary.stars} label={`${summary.stars}/3`} />}
            <SummaryCards
              items={[
                [t('Score'), snapshot.score],
                [t('Best combo'), snapshot.bestCombo],
                [t('Accuracy'), `${snapshot.accuracy.toFixed(0)}%`],
                [unitLabel, formatSpeed(snapshot.wpm, speedUnit)],
              ]}
            />
            {endActions}
          </div>
        )}
        {snapshot.status === 'game-over' && (
          <div className="rf-arcade-overlay" role="dialog" aria-label={t('Game over')}>
            <span className="rf-arcade-kicker">
              {t('Wave')} {snapshot.wave}
            </span>
            <h2 className="rf-arcade-title">{t('Game over')}</h2>
            {record && <span className="rf-arcade-record">{t('New record!')}</span>}
            <SummaryCards
              items={[
                [t('Score'), snapshot.score],
                [t('Kills'), snapshot.kills],
                [t('Accuracy'), `${snapshot.accuracy.toFixed(0)}%`],
                [unitLabel, formatSpeed(snapshot.wpm, speedUnit)],
              ]}
            />
            {endActions}
          </div>
        )}
      </div>

      <ComboDock
        layout={layout}
        geometry={geometry}
        combo={combo}
        activeStep={activeStep}
        message={dockMessage}
        hintsEnabled={hints}
        keyboardOpen={keyboardOpen}
        onToggleKeyboard={() => {
          setKeyboardOpen((v) => !v);
          refocus();
        }}
        t={t}
      />
    </div>
  );
}
