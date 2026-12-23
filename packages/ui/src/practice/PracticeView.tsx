// PracticeView.tsx — the complete Flow view: config bar, live metrics, smart input
// (selected layout + dead keys), combination hint, mini keyboard and results.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from 'react';
import { analyzeKeystrokes, ghostLeadMs, ghostPosition, resolveCharacter } from '@rafale/core';
import type { GhostRun, KeyInput, LogicalLayout, PersonalBest, PracticeConfig, PracticeSnapshot } from '@rafale/core';
import { useAutoPause } from '../hooks/useAutoPause';
import { useCapsLock } from '../hooks/useCapsLock';
import { useMetronome } from '../hooks/useMetronome';
import { CapsLockBadge } from '../components/CapsLockBadge';
import { ComboHint } from '../components/ComboHint';
import type { PhysicalGeometry } from '../keyboards/types';
import { typeableCodeSnippets, typeableQuotes, typeableWords } from '../keyboards/typeable';
import { useSmartTypingInput } from '../keyboards/useSmartTypingInput';
import type { ComboSteps } from '../keyboards/useKeyboardEngine';
import type { SpeedUnit } from '../settings';
import { LiveMeter } from './LiveMeter';
import { MiniKeyboardDock } from './MiniKeyboardDock';
import { PracticeResults } from './PracticeResults';
import { TestConfigBar } from './TestConfigBar';
import { WordStream } from './WordStream';
import { usePracticeTest } from './usePracticeTest';
import { EMPTY_PRACTICE_SOURCE } from './types';
import type { PracticeLanguageSource } from './types';
import { keyVariantOf } from '../sound/typingSfx';
import type { KeyVariant, TypingSfxKind } from '../sound/typingSfx';

export interface PracticeViewProps {
  sources: readonly PracticeLanguageSource[];
  language: string;
  onLanguageChange: (language: string) => void;
  config: PracticeConfig;
  onConfigChange: (patch: Partial<PracticeConfig>) => void;
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  speedUnit?: SpeedUnit;
  focusMode?: boolean;
  metronomeWpm?: number;
  onFocusChange?: (focused: boolean) => void;
  onSound?: (kind: TypingSfxKind, variant?: KeyVariant) => void;
  t?: (key: string) => string;
  /** True while a modal dialog is open: pauses an active test. */
  blocked?: boolean;
  /** false: do not focus the typing area on mount (when arriving from the tab bar by keyboard). */
  autoFocusOnMount?: boolean;
  /** Ghost of the best run on this track; shown while typing. */
  ghost?: GhostRun | null;
  /** Resolves the ghost for the active snapshot (e.g. per quote/code snippet). */
  ghostFor?: (snapshot: PracticeSnapshot) => GhostRun | null;
  /** Called once when a test ends; returns the comparison with the previous best. */
  onFinished?: (snapshot: PracticeSnapshot) => PracticeFinishInfo | void;
  /** Title of your own text (custom mode). */
  customTitle?: string;
  onClearCustom?: () => void;
}

export interface PracticeFinishInfo {
  previousBest?: PersonalBest;
  isBest: boolean;
}

const CODE_LANG_LABELS: Readonly<Record<string, string>> = {
  js: 'JavaScript',
  ts: 'TypeScript',
  py: 'Python',
  rs: 'Rust',
  go: 'Go',
  sql: 'SQL',
  web: 'HTML / CSS',
  sh: 'Shell',
};

export function PracticeView({
  sources,
  language,
  onLanguageChange,
  config,
  onConfigChange,
  layout,
  geometry,
  speedUnit = 'wpm',
  focusMode = true,
  metronomeWpm = 0,
  onFocusChange,
  onSound,
  t = (s) => s,
  blocked = false,
  autoFocusOnMount = true,
  ghost = null,
  ghostFor,
  onFinished,
  customTitle,
  onClearCustom,
}: PracticeViewProps) {
  const activeSource =
    sources.find((s) => s.id === language) ??
    sources[0] ?? { id: 'en', label: 'English', source: EMPTY_PRACTICE_SOURCE };
  const source = useMemo(() => {
    const base = activeSource.source;
    const words = base.words.length > 0 ? typeableWords(layout, base.words) : base.words;
    const commonWords =
      base.commonWords !== undefined && base.commonWords.length > 0
        ? typeableWords(layout, base.commonWords)
        : base.commonWords;
    const quotes =
      base.quotes !== undefined && base.quotes.length > 0
        ? typeableQuotes(layout, base.quotes)
        : base.quotes;
    const code =
      base.code !== undefined && base.code.length > 0
        ? typeableCodeSnippets(layout, base.code)
        : base.code;
    return {
      ...base,
      words: words.length > 0 ? words : base.words,
      ...(commonWords !== undefined ? { commonWords: commonWords.length > 0 ? commonWords : base.commonWords } : {}),
      ...(quotes !== undefined ? { quotes: quotes.length > 0 ? quotes : base.quotes } : {}),
      ...(code !== undefined ? { code: code.length > 0 ? code : base.code } : {}),
    };
  }, [activeSource, layout]);
  const codeLanguages = useMemo(() => {
    const ids = new Set<string>();
    for (const s of source.code ?? []) {
      if (s.language) ids.add(s.language);
    }
    return [...ids].map((id) => ({ id, label: CODE_LANG_LABELS[id] ?? id.toUpperCase() }));
  }, [source.code]);
  const test = usePracticeTest({ source, config });
  const { snapshot } = test;
  const capsLock = useCapsLock();
  useMetronome(snapshot.status === 'running' && !snapshot.paused, metronomeWpm, () => onSound?.('beat'));
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [dockOpen, setDockOpen] = useState(false);
  const [focusLost, setFocusLost] = useState(false);

  const refocus = useCallback(() => {
    requestAnimationFrame(() => rootRef.current?.focus());
  }, []);

  // A new engine on config or language changes; give focus back to the typing area.
  const skipInitialFocus = useRef(autoFocusOnMount === false);
  useEffect(() => {
    if (skipInitialFocus.current) {
      skipInitialFocus.current = false;
      return;
    }
    refocus();
  }, [
    language,
    config.mode,
    config.durationSec,
    config.wordCount,
    config.punctuation,
    config.numbers,
    config.wordSet,
    config.quoteId,
    config.codeId,
    config.customText,
    config.customKind,
    refocus,
  ]);

  const handleInput = useCallback(
    (input: KeyInput) => {
      if (input.kind === 'backspace') {
        test.backspace();
        return;
      }
      const ch = input.char ?? '';
      if (ch.length !== 1) return;
      const expected = snapshot.targetText[snapshot.typed.length];
      if (snapshot.status === 'finished') return;
      test.pressChar(ch);
      onSound?.(expected === ch ? 'key' : 'error', keyVariantOf(ch));
    },
    [test, snapshot, onSound],
  );

  const smartInput = useSmartTypingInput({ layout, onKey: handleInput });

  // Result sound and recording when the test ends (once per test).
  const prevStatus = useRef(snapshot.status);
  const [finishInfo, setFinishInfo] = useState<PracticeFinishInfo | null>(null);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  useEffect(() => {
    if (prevStatus.current !== 'finished' && snapshot.status === 'finished') {
      onSound?.('complete');
      const info = snapshot.stats.typedChars > 0 ? onFinishedRef.current?.(snapshot) : undefined;
      setFinishInfo(info ?? null);
    }
    if (snapshot.status !== 'finished') setFinishInfo(null);
    prevStatus.current = snapshot.status;
  }, [snapshot, onSound]);
  const report = useMemo(
    () => (snapshot.status === 'finished' ? analyzeKeystrokes(snapshot.keystrokes) : null),
    [snapshot.status, snapshot.keystrokes],
  );

  // Ghost: where the best run was at this moment, updated every frame while the test runs.
  const resolvedGhost = ghostFor !== undefined ? ghostFor(snapshot) : ghost;
  const [ghostIndex, setGhostIndex] = useState<number | null>(null);
  const showGhost = resolvedGhost !== null && resolvedGhost.marks.length > 0 && snapshot.status !== 'finished';
  const elapsedNow = test.elapsed;
  useEffect(() => {
    if (!showGhost || resolvedGhost === null) {
      setGhostIndex(null);
      return;
    }
    if (snapshot.status !== 'running' || snapshot.paused) {
      setGhostIndex((prev) => (snapshot.status === 'idle' ? 0 : prev));
      return;
    }
    let raf = 0;
    const loop = () => {
      const i = ghostPosition(resolvedGhost.marks, elapsedNow());
      setGhostIndex((prev) => (prev === i ? prev : i));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [showGhost, resolvedGhost, snapshot.status, snapshot.paused, elapsedNow]);
  const lead =
    showGhost && resolvedGhost !== null
      ? ghostLeadMs(resolvedGhost.marks, snapshot.typed.length, snapshot.elapsedMs)
      : null;
  const ghostProgress =
    showGhost && ghostIndex !== null && snapshot.mode !== 'time' && snapshot.targetText.length > 0
      ? ghostIndex / snapshot.targetText.length
      : null;

  const focusActive = focusMode && snapshot.status === 'running';
  useEffect(() => {
    onFocusChange?.(focusActive);
    return () => {
      if (focusActive) onFocusChange?.(false);
    };
  }, [focusActive, onFocusChange]);

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && snapshot.status === 'running') {
      e.preventDefault();
      smartInput.reset();
      test.restart();
      refocus();
      return;
    }
    if (snapshot.status === 'finished') return;
    if (smartInput.handleKeyDown(e)) e.preventDefault();
  };

  const focusUnlessControl = (e: ReactMouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button,select,input,textarea,a')) return;
    refocus();
  };

  // Focus-lost overlay: the first meaningful key removes it; nothing is typed.
  useEffect(() => {
    if (!focusLost) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return;
      if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape'].includes(e.key)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.key)) return;
      const target = e.target as HTMLElement | null;
      if (target !== null && typeof target.closest === 'function') {
        if (
          target.isContentEditable ||
          target.closest('button, select, input, textarea, a, [role="tab"], [role="listbox"], .rf-rail, .rf-context') !== null
        ) {
          return;
        }
      }
      e.preventDefault();
      e.stopPropagation();
      setFocusLost(false);
      rootRef.current?.focus();
    };
    window.addEventListener('keydown', onWindowKey, true);
    return () => window.removeEventListener('keydown', onWindowKey, true);
  }, [focusLost]);

  // The clock stops while focus is lost, the tab is hidden or a dialog opens.
  const { pause: pauseTest, resume: resumeTest } = test;
  useAutoPause({
    active: snapshot.status === 'running' && !snapshot.paused,
    blocked,
    onPause: pauseTest,
  });
  useEffect(() => {
    if (focusLost || blocked) pauseTest();
    else resumeTest();
  }, [focusLost, blocked, pauseTest, resumeTest]);

  const handleFlowBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    if (snapshot.status === 'finished') return;
    const next = e.relatedTarget as Node | null;
    if (next !== null && e.currentTarget.contains(next)) return;
    setFocusLost(true);
  };
  const dismissFlowFocusLoss = () => {
    setFocusLost(false);
    refocus();
  };

  const expectedChar =
    snapshot.status === 'finished' ? null : (snapshot.targetText[snapshot.typed.length] ?? null);
  const combo: ComboSteps | null = expectedChar !== null ? resolveCharacter(layout, expectedChar) : null;
  let activeStep = 0;
  if (smartInput.pendingDead !== null && combo !== null && combo.length > 1) {
    const first = combo[0];
    if (first !== undefined && 'dead' in first && first.dead === smartInput.pendingDead) activeStep = 1;
  }
  const comboNeedsHint =
    combo !== null && combo.some((step) => step.modifiers.length > 0 || 'dead' in step);

  const retry = () => {
    smartInput.reset();
    test.restart(snapshot.config.seed);
    refocus();
  };
  const next = () => {
    smartInput.reset();
    test.restart();
    refocus();
  };
  const restart = () => {
    smartInput.reset();
    test.restart();
    refocus();
  };

  return (
    <div
      ref={rootRef}
      className={`rf-flow${focusActive ? ' is-focus' : ''}`}
      tabIndex={0}
      aria-label={t('Typing test')}
      onKeyDown={handleKeyDown}
      onMouseDown={focusUnlessControl}
      onFocus={() => setFocusLost(false)}
      onBlur={handleFlowBlur}
    >
      <div className="rf-flow-config">
        <TestConfigBar
          config={config}
          onChange={onConfigChange}
          languages={sources.map((s) => ({ id: s.id, label: s.label }))}
          language={activeSource.id}
          onLanguageChange={onLanguageChange}
          codeLanguages={codeLanguages}
          onRestart={restart}
          t={t}
          customTitle={customTitle}
          onClearCustom={onClearCustom}
        />
      </div>

      <div className="rf-flow-stage">
        {snapshot.status === 'finished' ? (
          <PracticeResults
            snapshot={snapshot}
            speedUnit={speedUnit}
            onRetry={retry}
            onNext={next}
            onClose={retry}
            t={t}
            report={report ?? undefined}
            layout={layout}
            previousBest={finishInfo?.previousBest}
            isBest={finishInfo?.isBest ?? false}
          />
        ) : (
          <>
            <LiveMeter snapshot={snapshot} speedUnit={speedUnit} t={t} ghostLeadMs={lead} ghostProgress={ghostProgress} />
            {snapshot.quote !== undefined && (
              <div className="rf-flow-source">{snapshot.quote.source}</div>
            )}
            {snapshot.code !== undefined && (
              <div className="rf-flow-source">{snapshot.code.title}</div>
            )}
            <WordStream
              targetText={snapshot.targetText}
              typed={snapshot.typed}
              extra={snapshot.extra}
              status={snapshot.status}
              ariaLabel={t('Test text')}
              ghostIndex={showGhost ? ghostIndex : null}
            />
            {comboNeedsHint && combo !== null && (
              <div className="rf-flow-combo">
                <ComboHint steps={combo} activeStep={activeStep} layout={layout} platform={geometry.options.platform} t={t} />
              </div>
            )}
            <div className="rf-flow-footer">
              <MiniKeyboardDock
                layout={layout}
                geometry={geometry}
                combo={combo}
                activeStep={activeStep}
                open={dockOpen}
                onToggle={() => {
                  setDockOpen((v) => !v);
                  refocus();
                }}
                t={t}
              />
              <span className="rf-flow-tip">
                <CapsLockBadge active={capsLock} t={t} />{' '}
                {focusMode
                  ? t('Focus mode hides controls while you type')
                  : t('Start typing to begin')}
              </span>
            </div>
          </>
        )}
        {focusLost && snapshot.status !== 'finished' && (
          <div
            className="rf-flow-focus-overlay"
            role="button"
            tabIndex={0}
            onClick={dismissFlowFocusLoss}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                dismissFlowFocusLoss();
              }
            }}
          >
            {t('Click or press any key to continue')}
          </div>
        )}
      </div>
    </div>
  );
}
