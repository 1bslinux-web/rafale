import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PracticeCodeSnippet } from '@rafale/core';
import { parseKeyboardLayouts } from '../src/keyboards/catalog';
import { canTypeOn, canTypeText, typeableCodeSnippets } from '../src/keyboards/typeable';

const layouts = parseKeyboardLayouts(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../data/keyboards/layouts.json'), 'utf8')),
);
const layout = (id: string) => layouts.find((l) => l.id === id)!;
const snippets = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../data/practice/code/snippets.json'), 'utf8'),
).snippets as PracticeCodeSnippet[];

describe('canTypeOn / canTypeText', () => {
  it('accepts direct keys, dead keys and dead-key compositions', () => {
    const frFr = layout('fr-FR');
    const can = canTypeOn(frFr);
    expect(can('a')).toBe(true);
    expect(can('ê')).toBe(true);
    expect(can('^')).toBe(true);
    expect(can('œ')).toBe(false);
    expect(canTypeText(frFr, "Le silence éternel m'effraie.")).toBe(true);
  });

  it('treats a dead key whose space combination is another character as untypeable', () => {
    const frCh = layout('fr-CH');
    expect(canTypeOn(frCh)('¨')).toBe(false);
    expect(canTypeOn(frCh)('"')).toBe(true);
  });
});

describe('typeableCodeSnippets', () => {
  it('drops snippets that need a character the active layout cannot type', () => {
    const itIt = typeableCodeSnippets(layout('it-IT'), snippets);
    expect(itIt.map((s) => s.id)).not.toContain('js-destructure');
    expect(itIt).toHaveLength(snippets.length - 1);
    expect(typeableCodeSnippets(layout('en-US'), snippets)).toHaveLength(snippets.length);
    // After the dead-key fix the backtick is dead key + Space on tr-Q.
    expect(typeableCodeSnippets(layout('tr-Q'), snippets).map((s) => s.id)).toContain('js-destructure');
  });
});
