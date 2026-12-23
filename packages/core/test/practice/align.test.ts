import { describe, expect, it } from 'vitest';
import { PracticeEngine, ghostMarks } from '../../src';
import type { PracticeConfig, PracticeSnapshot, PracticeSource } from '../../src';

const source: PracticeSource = { words: ['ab'], code: [{ id: 'c1', title: 'Code', text: 'one two' }] };

/** Types `keys` 100 ms apart into `text`; `<` is Backspace. */
function run(text: string, keys: string, config: PracticeConfig = {}): PracticeSnapshot {
  let now = 1000;
  const engine = new PracticeEngine(source, { mode: 'custom', customText: text, seed: 1, ...config }, { now: () => now });
  for (const key of keys) {
    if (key === '<') engine.backspace();
    else engine.pressChar(key);
    now += 100;
  }
  return engine.snapshot();
}

describe('realigning on Space', () => {
  it('a missing letter costs one word, not the rest of the text', () => {
    const s = run('one world two', 'one wrld two');
    expect(s.status).toBe('finished');
    expect([s.stats.correctChars, s.stats.wrongChars]).toEqual([9, 4]);
    expect([s.stats.correctKeystrokes, s.stats.totalKeystrokes]).toEqual([9, 13]);
    expect(s.stats.typedChars).toBe(12); // the skipped letter was never typed
  });

  it('an extra letter waits at the space', () => {
    const s = run('one two', 'onee two');
    expect(s.status).toBe('finished');
    expect([s.stats.wrongChars, s.stats.correctKeystrokes, s.stats.totalKeystrokes]).toEqual([0, 7, 8]);
    expect(s.stats.extraChars).toBe(1);
    expect(run('one two', 'onee< two').stats.extraChars).toBe(0); // corrected
    expect(run('one two', 'onexx').stats.extraChars).toBe(2);
  });

  it('a forgotten space keeps the finished word', () => {
    const s = run('one two', 'onetwo');
    expect([s.typed, s.extra]).toEqual(['one', 3]);
    expect(run('one two', 'onetwo<<<').typed).toBe('one');
  });

  it('Backspace undoes extra keys first and a jump at once', () => {
    expect(run('one two', 'onexx<')).toMatchObject({ typed: 'one', extra: 1 });
    expect(run('one two', 'onexx<<<').typed).toBe('on');
    expect(run('world two', 'wo <').typed).toBe('wo');
  });

  it('a double space does not skip a word', () => {
    expect(run('one two', 'one  ')).toMatchObject({ typed: 'one ', extra: 1 });
    expect(run('one two', ' ')).toMatchObject({ typed: '', extra: 1 });
  });

  it('Space ends the test inside the last word; Enter ends a line', () => {
    const s = run('one two', 'one t ');
    expect([s.status, s.stats.wrongChars]).toEqual(['finished', 2]);
    expect(run('one\ntwo', 'o\nt').typed).toBe('o\u0000\u0000\nt');
    expect(run('one\ntwo', 'o ').typed).toBe('o ');
  });

  it('code keeps every position', () => {
    expect(run('one two', 'o ', { customKind: 'code' }).typed).toBe('o ');
    expect(run('one two', 'onex', { customKind: 'code' }).typed).toBe('onex');
    expect(run('', 'onex', { mode: 'code' }).typed).toBe('onex');
  });

  it('the ghost passes skipped letters at the time of the jump', () => {
    expect(ghostMarks(run('world two', 'w t').keystrokes)).toEqual([0, 100, 100, 100, 100, 100, 200]);
  });
});
