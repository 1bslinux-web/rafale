import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCurriculum, resolveCharacter } from '../../src/index';
import type { LogicalLayout } from '../../src/index';

const dataDir = join(__dirname, '..', '..', '..', '..', 'data');
const layouts = (JSON.parse(readFileSync(join(dataDir, 'keyboards', 'layouts.json'), 'utf8')) as {
  layouts: LogicalLayout[];
}).layouts;
const wordsFor = (lang: string): string[] =>
  (JSON.parse(readFileSync(join(dataDir, 'practice', 'words', lang, '1k.json'), 'utf8')) as { words: string[] })
    .words;
const layout = (id: string): LogicalLayout => layouts.find((l) => l.id === id)!;

describe('buildCurriculum', () => {
  it('is deterministic for a layout', () => {
    const a = buildCurriculum(layout('fr-CH'), { words: wordsFor('fr') });
    const b = buildCurriculum(layout('fr-CH'), { words: wordsFor('fr') });
    expect(a).toEqual(b);
  });

  it('follows the physical keys of the layout', () => {
    const qwertz = buildCurriculum(layout('fr-CH'), { words: wordsFor('fr') });
    const azerty = buildCurriculum(layout('fr-FR'), { words: wordsFor('fr') });
    const turkishF = buildCurriculum(layout('tr-F'), { words: wordsFor('tr') });
    expect(qwertz.courses[0]!.lessons[0]!.newKeys).toEqual(['f', 'j']);
    // Home row of Turkish F: index fingers rest on 'a' and 'k'.
    expect(turkishF.courses[0]!.lessons[0]!.newKeys).toEqual(['a', 'k']);
    // AZERTY: KeyA types 'q' on the home row.
    expect(azerty.courses[0]!.lessons.flatMap((l) => l.newKeys)).toContain('q');
    // QWERTZ: the key under the right index finger on the top row is 'z'.
    expect(qwertz.courses[1]!.lessons.flatMap((l) => l.newKeys)).toContain('z');
  });

  it('orders courses from the home row to free text', () => {
    const c = buildCurriculum(layout('en-US'), { words: wordsFor('en') });
    expect(c.courses.map((course) => course.id)).toEqual([
      'home',
      'top',
      'bottom',
      'capitals',
      'punctuation',
      'numbers',
      'words',
    ]);
    for (const course of c.courses) {
      expect(course.lessons.length).toBeGreaterThan(0);
      expect(course.lessons.map((l) => l.id)).toEqual(course.lessons.map((_, i) => i + 1));
    }
  });

  it('row lessons only use keys learned so far', () => {
    for (const id of ['fr-CH', 'tr-Q', 'tr-F', 'de-DE', 'en-US']) {
      const l = layout(id);
      const c = buildCurriculum(l, { words: wordsFor(l.language) });
      const learned = new Set<string>([' ']);
      for (const course of c.courses.filter((x) => ['home', 'top', 'bottom'].includes(x.id))) {
        for (const lesson of course.lessons) {
          for (const k of lesson.newKeys) learned.add(k);
          for (const ch of lesson.text) expect(learned.has(ch), `${id} ${course.id}#${lesson.id} '${ch}'`).toBe(true);
        }
      }
    }
  });

  it('every character of every lesson can be typed on its layout', () => {
    for (const l of layouts) {
      const c = buildCurriculum(l, { words: wordsFor(l.language) });
      for (const course of c.courses) {
        for (const lesson of course.lessons) {
          expect(lesson.text.length).toBeGreaterThan(20);
          expect(lesson.text).toBe(lesson.text.trim());
          for (const ch of new Set(lesson.text)) {
            if (ch === ' ') continue;
            expect(resolveCharacter(l, ch), `${l.id} ${course.id}#${lesson.id} '${ch}'`).not.toBeNull();
          }
        }
      }
    }
  });

  it('only uses real case pairs for capitals', () => {
    const c = buildCurriculum(layout('fr-CH'), { words: wordsFor('fr') });
    const capitals = c.courses.find((course) => course.id === 'capitals')!;
    const keys = capitals.lessons.flatMap((l) => l.newKeys);
    expect(keys).toContain('F');
    expect(keys).not.toContain('ö'); // Shift+é on Swiss layouts
    const tr = buildCurriculum(layout('tr-Q'), { words: wordsFor('tr') });
    const trKeys = tr.courses.find((course) => course.id === 'capitals')!.lessons.flatMap((l) => l.newKeys);
    expect(trKeys).toContain('İ');
    expect(trKeys).toContain('I');
  });

  it('falls back to drills without a word list', () => {
    const c = buildCurriculum(layout('en-US'));
    expect(c.courses.length).toBeGreaterThan(3);
    expect(c.courses.every((course) => course.lessons.every((l) => l.kind !== 'words'))).toBe(true);
  });

  it('adds an accents course for layouts with unlearned number-row, shift or dead-key letters', () => {
    const fr = buildCurriculum(layout('fr-FR'), { words: wordsFor('fr') });
    const frAccents = fr.courses.find((c) => c.id === 'accents');
    expect(frAccents).toBeDefined();
    expect(frAccents!.lessons.flatMap((l) => l.newKeys)).toEqual(expect.arrayContaining(['é', 'è', 'ç', 'à']));

    const de = buildCurriculum(layout('de-DE'), { words: wordsFor('de') });
    const deAccents = de.courses.find((c) => c.id === 'accents');
    expect(deAccents).toBeDefined();
    expect(deAccents!.lessons.flatMap((l) => l.newKeys)).toContain('ß');

    const frCh = buildCurriculum(layout('fr-CH'), { words: wordsFor('fr') });
    const frChAccents = frCh.courses.find((c) => c.id === 'accents');
    expect(frChAccents).toBeDefined();
    expect(frChAccents!.lessons.flatMap((l) => l.newKeys)).toEqual(expect.arrayContaining(['ç', 'ê']));
  });
});
