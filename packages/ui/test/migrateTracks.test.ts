import { describe, expect, it } from 'vitest';
import { emptyHistory, legacyTextId, splitTextParts, textId } from '@rafale/core';
import type { HistoryData, SessionRecord } from '@rafale/core';
import { migrateTracks } from '../src/history/migrate';
import { HISTORY_KEY, createHistoryStore } from '../src/history/store';
import { TEXTS_KEY } from '../src/history/texts';
import { createMemoryStorage } from '../src/storage';

let n = 0;
function session(track: string, layoutId: string, startedAt: number, wpm: number): SessionRecord {
  const mode = track.startsWith('training') ? 'training' : 'flow';
  return { id: `s${n++}`, mode, track, layoutId, startedAt, durationMs: 30_000, wpm, accuracy: 97, chars: 200, errors: 2 };
}

function history(part: Partial<HistoryData>): HistoryData {
  return { ...emptyHistory(), ...part };
}

const best = (wpm: number, at: number) => ({ wpm, accuracy: 97, at });
const ghost = (wpm: number, at: number) => ({ d: [0, 100, 100], wpm, accuracy: 97, at });

describe('migrateTracks', () => {
  it('knows the text id of v0.4', () => {
    expect(legacyTextId('hello world')).toBe('1n91413');
  });

  it('moves time and words records to the layout of their sessions', () => {
    const old = 'flow:tr:time:30';
    const out = migrateTracks(
      history({
        sessions: [session(old, 'tr-Q', 1, 45), session(old, 'tr-Q', 2, 50), session(old, 'tr-F', 3, 40)],
        bests: { [old]: best(50, 2) },
        ghosts: { [old]: ghost(50, 99) },
      }),
      [],
    );
    expect(out.sessions.map((s) => s.track)).toEqual([`${old}:tr-Q`, `${old}:tr-Q`, `${old}:tr-F`]);
    expect(out.bests).toEqual({ [`${old}:tr-Q`]: best(50, 2), [`${old}:tr-F`]: best(40, 3) });
    expect(out.ghosts).toEqual({ [`${old}:tr-Q`]: ghost(50, 99) });
  });

  it('keeps the faster record when both versions left one', () => {
    const old = 'flow:en:time:30';
    const run = (newer: number) =>
      migrateTracks(
        history({
          sessions: [session(old, 'en-US', 1, 50)],
          bests: { [old]: best(50, 1), [`${old}:en-US`]: best(newer, 7) },
          ghosts: { [old]: ghost(50, 1), [`${old}:en-US`]: ghost(newer, 7) },
        }),
        [],
      );
    expect(run(60).bests).toEqual({ [`${old}:en-US`]: best(60, 7) });
    expect(run(60).ghosts).toEqual({ [`${old}:en-US`]: ghost(60, 7) });
    expect(run(45).bests).toEqual({ [`${old}:en-US`]: best(50, 1) });
    expect(run(45).ghosts).toEqual({ [`${old}:en-US`]: ghost(50, 1) });
  });

  it('handles the punctuation and numbers suffixes', () => {
    for (const suffix of ['p', 'n', 'pn']) {
      const old = `flow:en:words:25:${suffix}`;
      const out = migrateTracks(history({ sessions: [session(old, 'en-US', 1, 50)], bests: { [old]: best(50, 1) } }), []);
      expect(Object.keys(out.bests)).toEqual([`${old}:en-US`]);
    }
  });

  it('places a record whose own session is gone when all others share a layout', () => {
    const old = 'flow:en:time:30';
    const bests = { [old]: best(70, 1) };
    const one = migrateTracks(history({ sessions: [session(old, 'en-US', 5, 50)], bests }), []);
    expect(one.bests).toEqual({ [`${old}:en-US`]: best(70, 1) });
    const two = migrateTracks(
      history({ sessions: [session(old, 'en-US', 5, 50), session(old, 'en-DV', 6, 40)], bests }),
      [],
    );
    expect(two.bests[old]).toEqual(best(70, 1));
  });

  it('leaves what it cannot place', () => {
    const data = history({
      sessions: [session('flow:fr:quote', 'fr-FR', 1, 50), session('flow:en:time:30:en-US', 'en-US', 2, 50)],
      bests: {
        'flow:en:time:60': best(50, 1),
        'flow:fr:quote': best(50, 1),
        'flow:en:code': best(50, 1),
        'flow:en:time:30:ext:en-US': best(50, 1),
        'flow:en:time:30:en-US': best(50, 2),
        'flow:custom:zzz': best(50, 1),
        'arcade:normal:campaign': best(50, 1),
      },
    });
    expect(migrateTracks(data, ['some other text'])).toBe(data);
  });

  it('moves records of texts that are still saved', () => {
    const text = 'A text of my own.';
    const flow = `flow:custom:${legacyTextId(text)}`;
    const lesson = `training:en-US:custom:${legacyTextId(text)}`;
    const data = history({
      sessions: [session(flow, 'en-US', 1, 50), session(lesson, 'en-US', 2, 40)],
      bests: { [flow]: best(50, 1), [lesson]: { ...best(40, 2), stars: 3 } },
      ghosts: { [lesson]: ghost(40, 2) },
    });
    const newFlow = `flow:custom:${textId(text)}:en-US`;
    const newLesson = `training:en-US:custom:${textId(text)}`;
    const out = migrateTracks(data, [text]);
    expect(out.sessions.map((s) => s.track)).toEqual([newFlow, newLesson]);
    expect(out.bests).toEqual({ [newFlow]: best(50, 1), [newLesson]: { ...best(40, 2), stars: 3 } });
    expect(out.ghosts).toEqual({ [newLesson]: ghost(40, 2) });
    expect(migrateTracks(data, [])).toBe(data);
  });

  it('files an indented code text under the id Flow looks up', () => {
    const text = '    foo(bar);\n    baz();';
    const old = `flow:custom:${legacyTextId(text)}`;
    const data = history({ sessions: [session(old, 'en-US', 1, 50)], bests: { [old]: best(50, 1) } });
    const typed = splitTextParts(text)[0]!;
    expect(Object.keys(migrateTracks(data, [text]).bests)).toEqual([`flow:custom:${textId(typed)}:en-US`]);
  });

  it('changes nothing the second time and never edits its input', () => {
    const old = 'flow:en:time:30';
    const data = history({ sessions: [session(old, 'en-US', 1, 50)], bests: { [old]: best(50, 1) } });
    const before = structuredClone(data);
    const once = migrateTracks(data, []);
    expect(data).toEqual(before);
    expect(migrateTracks(once, [])).toBe(once);
  });

  it('runs when the store loads and when a history is imported', () => {
    const text = 'A text of my own.';
    const old = `flow:custom:${legacyTextId(text)}`;
    const json = JSON.stringify(history({ sessions: [session(old, 'en-US', 1, 50)], bests: { [old]: best(50, 1) } }));
    const texts = JSON.stringify([{ id: 'x', title: 'T', text, kind: 'prose', addedAt: 1 }]);
    const track = `flow:custom:${textId(text)}:en-US`;
    const loaded = createHistoryStore(createMemoryStorage({ [HISTORY_KEY]: json, [TEXTS_KEY]: texts }));
    expect(Object.keys(loaded.get().bests)).toEqual([track]);
    const imported = createHistoryStore(createMemoryStorage({ [TEXTS_KEY]: texts }));
    expect(imported.importJson(json)).toBe(true);
    expect(Object.keys(imported.get().bests)).toEqual([track]);
  });
});
