import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CharResult, LessonGoals, LessonRating, LessonStats } from '@rafale/core';
import { TypingArea } from '../src/components/TypingArea';
import { HandGuide } from '../src/components/HandGuide';
import { HintBar } from '../src/components/HintBar';
import { StatsBar } from '../src/components/StatsBar';
import { ResultsPanel } from '../src/components/ResultsPanel';
import { SettingsDrawer } from '../src/components/SettingsDrawer';
import { identityTranslator } from '../src/i18n/i18n';
import { defaultSettings } from '../src/settings';

const t = identityTranslator;

// ---- TypingArea ----
describe('TypingArea', () => {
  const baseProps = {
    text: 'abc def',
    results: ['correct', 'wrong', 'pending', 'pending', 'corrected', 'pending'] as CharResult[],
    position: 2,
    fontScale: 1,
    onKey: () => {},
  };

  it('character state classes and the active cursor', () => {
    render(<TypingArea {...baseProps} />);
    const spans = screen.getByRole('textbox').querySelectorAll('.rf-char');
    expect(spans[0].className).toContain('rf-char-correct');
    expect(spans[1].className).toContain('rf-char-wrong');
    expect(spans[2].className).toContain('rf-char-active');
    expect(spans[2].className).toContain('rf-char-pending');
    expect(spans[4].className).toContain('rf-char-corrected');
  });

  it('long text: windowing (… ellipses around the cursor)', () => {
    const long = 'x'.repeat(500);
    const results = new Array<CharResult>(500).fill('pending');
    render(<TypingArea {...baseProps} text={long} results={results} position={100} />);
    const box = screen.getByRole('textbox');
    expect(box.textContent).toContain('…');
    // window: 100-24=76 .. 100+240=340 → 264 character spans + 2 ellipses
    const spans = box.querySelectorAll('.rf-char');
    expect(spans.length).toBe(264 + 2);
  });

  it('keyboard event → KeyInput (char/space/enter/backspace; modifier combos and named keys ignored)', () => {
    const onKey = vi.fn();
    render(<TypingArea {...baseProps} onKey={onKey} />);
    const box = screen.getByRole('textbox');
    fireEvent.keyDown(box, { key: 'a' });
    fireEvent.keyDown(box, { key: ' ' });
    fireEvent.keyDown(box, { key: 'Enter' });
    fireEvent.keyDown(box, { key: 'Backspace' });
    expect(onKey.mock.calls.map((c) => c[0])).toEqual([
      { kind: 'char', char: 'a' },
      { kind: 'space', char: ' ' },
      { kind: 'enter', char: '\n' },
      { kind: 'backspace' },
    ]);
    onKey.mockClear();
    fireEvent.keyDown(box, { key: 'Shift' }); // named key → ignored
    fireEvent.keyDown(box, { key: 'a', ctrlKey: true }); // ctrl combo → ignored
    fireEvent.keyDown(box, { key: 'a', altGraphKey: true }); // AltGr → accepted
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it('no idle overlay (the hint lives in HintBar); the paused overlay shows', () => {
    const { rerender } = render(<TypingArea {...baseProps} />);
    expect(document.querySelector('.rf-typing-overlay')).toBeNull();
    expect(screen.queryByText('Start by pressing any key')).toBeNull();
    rerender(<TypingArea {...baseProps} paused pausedHint="Paused" />);
    expect(screen.getByText('Paused')).toBeTruthy();
  });

  it('while paused the first meaningful key resumes (nothing typed); a modifier does not', () => {
    const onKey = vi.fn();
    const onResume = vi.fn();
    render(<TypingArea {...baseProps} paused pausedHint="Paused" onResume={onResume} onKey={onKey} />);
    const box = screen.getByRole('textbox');
    fireEvent.keyDown(box, { key: 'Shift' });
    expect(onResume).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'a' });
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onKey).not.toHaveBeenCalled();
    // Clicking the overlay resumes too.
    fireEvent.click(document.querySelector('.rf-typing-overlay')!);
    expect(onResume).toHaveBeenCalledTimes(2);
  });

  it('smooth caret, space dot and shake class on a wrong key', () => {
    const { container, rerender } = render(
      <TypingArea
        text="a  b"
        results={['correct', 'wrong', 'pending', 'pending']}
        position={2}
        fontScale={1}
        onKey={() => {}}
        wrongTick={0}
      />,
    );
    expect(container.querySelector('.rf-typing-caret')).not.toBeNull();
    expect(container.querySelectorAll('.rf-char-space')).toHaveLength(2);
    expect(container.querySelector('.rf-char-space.rf-char-wrong')).not.toBeNull();
    expect(container.querySelector('.rf-char-space.rf-char-pending.rf-char-active')).not.toBeNull();
    expect(container.querySelector('.rf-typing-shake')).toBeNull();
    rerender(
      <TypingArea
        text="a  b"
        results={['correct', 'wrong', 'pending', 'pending']}
        position={2}
        fontScale={1}
        onKey={() => {}}
        wrongTick={1}
      />,
    );
    expect(container.querySelector('.rf-typing-shake')).not.toBeNull();
  });

  it('focus-lost overlay: the first key removes it without typing; focus returns to the box', () => {
    const onKey = vi.fn();
    const onResume = vi.fn();
    const onFocusLost = vi.fn();
    const { unmount } = render(
      <TypingArea
        {...baseProps}
        onKey={onKey}
        onResume={onResume}
        onFocusLost={onFocusLost}
        focusLostHint="Click to continue"
      />,
    );
    const box = screen.getByRole('textbox');
    box.focus();
    fireEvent.blur(box, { relatedTarget: document.body });
    expect(onFocusLost).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Click to continue')).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'a', code: 'KeyA' });
    expect(onKey).not.toHaveBeenCalled();
    expect(screen.queryByText('Click to continue')).toBeNull();
    expect(document.activeElement).toBe(box);
    expect(onResume).not.toHaveBeenCalled(); // active session: only the focus returns

    // Focus lost while paused: the first key resumes the session (without typing)
    onKey.mockClear();
    onResume.mockClear();
    unmount();
    const pausedRender = render(
      <TypingArea {...baseProps} paused pausedHint="Paused" onKey={onKey} onResume={onResume} />,
    );
    const box2 = pausedRender.getByRole('textbox');
    box2.focus();
    fireEvent.blur(box2, { relatedTarget: document.body });
    fireEvent.keyDown(document.body, { key: 'a', code: 'KeyA' });
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onKey).not.toHaveBeenCalled();
    expect(pausedRender.queryByText('Click or press any key to continue')).toBeNull();
  });
});

// ---- HandGuide (vkeyboardhand artwork — MIT, © 2026 ayuday) ----
describe('HandGuide', () => {
  it('both hands in one SVG: 2 silhouettes (fill + light inner line share d) + 5 creases', () => {
    const { container } = render(<HandGuide />);
    const bodies = container.querySelectorAll('path.rf-hand-body');
    const lines = container.querySelectorAll('path.rf-hand-body-line');
    expect(bodies).toHaveLength(2); // left and right silhouettes
    expect(lines).toHaveLength(2);
    expect(lines[0].getAttribute('d')).toBe(bodies[0].getAttribute('d')); // double outline: same silhouette
    expect(lines[1].getAttribute('d')).toBe(bodies[1].getAttribute('d'));
    for (const b of bodies) {
      const d = b.getAttribute('d') ?? '';
      expect(d.startsWith('M')).toBe(true);
      expect(/z$/i.test(d)).toBe(true); // closed silhouette
    }
    expect(container.querySelectorAll('path.rf-hand-crease')).toHaveLength(5); // 2 left + 3 right
  });

  it('proportional scale: the viewBox wraps both hands; preserveAspectRatio is never "none"', () => {
    const { container } = render(<HandGuide />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('116 137 374 251');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
  });

  it('wrist fade: linearGradient + mask (no hard bottom edge); ids are per instance', () => {
    const { container } = render(<HandGuide />);
    const grad = container.querySelector('linearGradient');
    const mask = container.querySelector('mask');
    expect(grad).not.toBeNull();
    expect(mask).not.toBeNull();
    const stops = grad!.querySelectorAll('stop');
    expect(stops).toHaveLength(3);
    expect(stops[0].getAttribute('stop-color')).toBe('#fff'); // top: fully visible
    expect(stops[1].getAttribute('stop-color')).toBe('#fff'); // up to the fade start
    expect(stops[1].getAttribute('offset')).toBe('0.86'); // HAND_FADE_START
    expect(stops[2].getAttribute('stop-color')).toBe('#000'); // wrist: fades out
    expect(stops[2].getAttribute('offset')).toBe('0.985'); // HAND_FADE_END
    // the mask wraps the body; two instances → different gradient and mask ids (useId)
    const g = container.querySelector('svg > g');
    expect(g?.getAttribute('mask')).toBe(`url(#${mask!.id})`);
    const { container: c2 } = render(<HandGuide />);
    expect(c2.querySelector('linearGradient')!.id).not.toBe(grad!.id);
    expect(c2.querySelector('mask')!.id).not.toBe(mask!.id);
  });

  it('active finger: one translucent dot ON the tip; moves when the hand or finger changes', () => {
    const { container, rerender } = render(<HandGuide activeHand="L" activeFinger={0} />);
    let dot = container.querySelector('circle.rf-hand-tip-active');
    expect(dot).not.toBeNull();
    expect(dot!.getAttribute('cx')).toBe('169.2'); // left pinky tip
    expect(dot!.getAttribute('cy')).toBe('159.6');
    rerender(<HandGuide activeHand="R" activeFinger={4} />);
    dot = container.querySelector('circle.rf-hand-tip-active');
    expect(dot!.getAttribute('cx')).toBe('321.8'); // right thumb tip (side lobe)
    expect(dot!.getAttribute('cy')).toBe('209');
    rerender(<HandGuide activeHand={null} activeFinger={null} />);
    expect(container.querySelector('circle.rf-hand-tip-active')).toBeNull();
    rerender(<HandGuide activeHand="L" activeFinger={null} />); // a hand but no finger
    expect(container.querySelector('circle.rf-hand-tip-active')).toBeNull();
  });
});

// ---- HintBar ----
describe('HintBar', () => {
  const homeChars = ['a', 's', 'd', 'f', 'j', 'k', 'l', 'é'];

  it('idle: start message and home position hint (8 kbd)', () => {
    render(<HintBar state="idle" idleHint="Start by pressing any key" homeChars={homeChars} t={t} />);
    expect(screen.getByText('Start by pressing any key')).toBeTruthy();
    expect(screen.getByText('Home position')).toBeTruthy();
    const kdbs = document.querySelectorAll('.rf-hintbar-keys kbd');
    expect(kdbs).toHaveLength(8);
    expect(kdbs[7].textContent).toBe('é');
  });

  it('active: no state message, only the home hint', () => {
    render(<HintBar state="active" idleHint="Start by pressing any key" homeChars={homeChars} t={t} />);
    expect(screen.queryByText('Start by pressing any key')).toBeNull();
    expect(screen.getByText('Home position')).toBeTruthy();
  });

  it('paused: pause message', () => {
    render(<HintBar state="paused" pausedHint="Paused" homeChars={homeChars} t={t} />);
    expect(screen.getByText('Paused')).toBeTruthy();
  });
});

// ---- StatsBar / ResultsPanel ----
function makeStats(overrides: Partial<LessonStats> = {}): LessonStats {
  return {
    elapsedMs: 65_000,
    keystrokes: 110,
    correctKeystrokes: 99,
    wrongKeystrokes: 11,
    backspaces: 4,
    correctChars: 96,
    wpm: 17.7,
    rawWpm: 20.3,
    accuracy: 90,
    progress: 42.6,
    ...overrides,
  };
}

const goals: LessonGoals = { accuracy: 92, wpm: 12 };

describe('StatsBar', () => {
  it('shows speed, accuracy, errors, time and progress', () => {
    render(<StatsBar stats={makeStats()} speedUnit="wpm" t={t} />);
    const text = screen.getByRole('group', { name: 'Live statistics' }).textContent ?? '';
    expect(text).toContain('18');
    expect(text).toContain('wpm');
    expect(text).toContain('90%');
    expect(text).toContain('1:05');
    expect(text).toContain('43%');
  });

  it('converts to characters per minute', () => {
    const { container } = render(<StatsBar stats={makeStats({ wpm: 20 })} speedUnit="cpm" t={t} />);
    expect(container.querySelector('.rf-stat-speed b')?.textContent).toBe('100');
    expect(container.querySelector('.rf-stat-speed i')?.textContent).toBe('cpm');
  });

  it('hides speed, accuracy and errors until 2 s or 5 correct characters', () => {
    const early = makeStats({ wpm: 58, accuracy: 100, wrongKeystrokes: 0, elapsedMs: 400, correctChars: 2, progress: 5 });
    const { rerender, container } = render(<StatsBar stats={early} speedUnit="wpm" t={t} />);
    const values = () => Array.from(container.querySelectorAll('.rf-stat b')).map((b) => b.textContent);
    expect(values()).toEqual(['—', '—', '—', '0:01', '5%']);

    rerender(<StatsBar stats={{ ...early, correctChars: 5, progress: 10 }} speedUnit="wpm" t={t} />);
    expect(values()).toEqual(['58', '100%', '0', '0:01', '10%']);

    rerender(<StatsBar stats={{ ...early, elapsedMs: 2000, correctChars: 0, progress: 10 }} speedUnit="wpm" t={t} />);
    expect(values()).toEqual(['58', '100%', '0', '0:02', '10%']);
  });
});

describe('ResultsPanel', () => {
  const failed: LessonRating = { stars: 0, accuracyMet: false, speedMet: false };
  const passed: LessonRating = { stars: 2, accuracyMet: true, speedMet: false };
  const perfect: LessonRating = { stars: 3, accuracyMet: true, speedMet: true };

  it('shows the verdict, the goals and six statistics cards', () => {
    render(
      <ResultsPanel stats={makeStats()} rating={passed} goals={goals} speedUnit="wpm" t={t} onRetry={() => {}} onNext={() => {}} />,
    );
    expect(screen.getByRole('dialog', { name: 'Lesson result' })).toBeTruthy();
    expect(screen.getByText('Well done!')).toBeTruthy();
    expect(screen.getByText('Meet the speed goal to earn the third star.')).toBeTruthy();
    expect(document.querySelectorAll('.rf-results-facts dt')).toHaveLength(5);
    const goalItems = screen.getByRole('list', { name: 'Goals' }).querySelectorAll('li');
    expect(goalItems[0]!.className).toBe('is-met');
    expect(goalItems[0]!.textContent).toContain('92%');
    expect(goalItems[1]!.className).toBe('');
    expect(goalItems[1]!.textContent).toContain('12 wpm');
    expect(document.querySelectorAll('.rf-star.is-on')).toHaveLength(2);
  });

  it('a failed lesson makes Retry the primary action', () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    const onNext = vi.fn();
    render(
      <ResultsPanel stats={makeStats()} rating={failed} goals={goals} speedUnit="wpm" t={t} onRetry={onRetry} onNext={onNext} />,
    );
    expect(screen.getByText('Too many errors')).toBeTruthy();
    const retry = screen.getByRole('button', { name: /Retry/ });
    expect(retry.className).toContain('rf-btn-primary');
    expect(document.activeElement).toBe(retry);
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Next lesson/ }));
    expect(onNext).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('shortcuts after a passed lesson: Enter next, R retry, Esc close', () => {
    vi.useFakeTimers();
    const onRetry = vi.fn();
    const onNext = vi.fn();
    const onClose = vi.fn();
    render(
      <ResultsPanel
        stats={makeStats()}
        rating={perfect}
        goals={goals}
        speedUnit="wpm"
        t={t}
        onRetry={onRetry}
        onNext={onNext}
        onClose={onClose}
      />,
    );
    const next = screen.getByRole('button', { name: /Next lesson/ });
    expect(document.activeElement).toBe(next);
    expect(next.querySelector('kbd.rf-kbd')?.textContent).toBe('Enter');
    expect(screen.getByRole('button', { name: /Retry/ }).querySelector('kbd.rf-kbd')?.textContent).toBe('R');
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'r' });
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    vi.advanceTimersByTime(600);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('hides Next after the last lesson', () => {
    render(
      <ResultsPanel stats={makeStats()} rating={perfect} goals={goals} speedUnit="cpm" t={t} onRetry={() => {}} onNext={null} />,
    );
    expect(screen.queryByRole('button', { name: /Next lesson/ })).toBeNull();
    expect(screen.getByRole('button', { name: /Retry/ }).className).toContain('rf-btn-primary');
    expect(document.querySelector('.rf-results-hero')?.textContent).toContain('cpm');
  });
});

// ---- SettingsDrawer ----
describe('SettingsDrawer', () => {
  const settings = defaultSettings();
  const props = { settings, onChange: vi.fn(), onClose: vi.fn(), t };

  it('renders nothing when closed and four groups when open', () => {
    const { rerender } = render(<SettingsDrawer {...props} open={false} />);
    expect(document.querySelector('.rf-drawer')).toBeNull();
    rerender(<SettingsDrawer {...props} open={true} />);
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
    for (const group of ['General', 'Training', 'Sound', 'Appearance']) {
      expect(screen.getByRole('region', { name: group })).toBeTruthy();
    }
  });

  it('lists interface languages by their own names and emits the locale id', () => {
    const onChange = vi.fn();
    render(<SettingsDrawer {...props} onChange={onChange} open={true} />);
    const select = screen.getByRole('combobox', { name: 'Language' }) as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual(['English', 'Türkçe', 'Français']);
    fireEvent.change(select, { target: { value: 'fr' } });
    expect(onChange).toHaveBeenCalledWith({ locale: 'fr' });
  });

  it('changes the speed unit and the wrong-key behaviour', () => {
    const onChange = vi.fn();
    render(<SettingsDrawer {...props} onChange={onChange} open={true} />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Speed unit' }), { target: { value: 'cpm' } });
    expect(onChange).toHaveBeenCalledWith({ speedUnit: 'cpm' });
    fireEvent.change(screen.getByRole('combobox', { name: 'On a wrong key' }), { target: { value: 'advance' } });
    expect(onChange).toHaveBeenCalledWith({ errorMode: 'advance' });
  });

  it('offers the system keyboard switch only when native detection is available', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SettingsDrawer {...props} onChange={onChange} open={true} />);
    expect(screen.queryByRole('checkbox', { name: 'Follow the system keyboard layout' })).toBeNull();

    rerender(<SettingsDrawer {...props} onChange={onChange} open={true} nativeKeyboard />);
    const box = screen.getByRole('checkbox', { name: 'Follow the system keyboard layout' }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith({ keyboardAuto: false });
  });

  it('toggles key sounds and finger colours, plays the test sound and closes on Escape', () => {
    const onChange = vi.fn();
    const onClose = vi.fn();
    const onTestSound = vi.fn();
    render(<SettingsDrawer {...props} onChange={onChange} onClose={onClose} onTestSound={onTestSound} open={true} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Key sounds' }));
    expect(onChange).toHaveBeenCalledWith({ keySounds: !settings.keySounds });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Finger zone colors' }));
    expect(onChange).toHaveBeenCalledWith({ fingerColors: !settings.fingerColors });
    fireEvent.click(screen.getByRole('button', { name: 'Test sound' }));
    expect(onTestSound).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
