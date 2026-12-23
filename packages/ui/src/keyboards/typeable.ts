// typeable.ts — which characters the active layout can type (direct key, modifier or dead key).
import { resolveCharacter } from '@rafale/core';
import type { LogicalLayout, PracticeCodeSnippet, PracticeQuote } from '@rafale/core';

/** Can this character be typed on the layout (directly, with a modifier or a dead key)? */
export function canTypeOn(layout: LogicalLayout): (ch: string) => boolean {
  const cache = new Map<string, boolean>();
  return (ch) => {
    if (ch === ' ' || ch === '\n') return true;
    let ok = cache.get(ch);
    if (ok === undefined) {
      ok = resolveCharacter(layout, ch) !== null;
      cache.set(ch, ok);
    }
    return ok;
  };
}

/** True when every character of the text can be typed on the layout. */
export function canTypeText(layout: LogicalLayout, text: string): boolean {
  const can = canTypeOn(layout);
  return [...text].every((ch) => ch === '\r' || can(ch));
}

/** The words whose every character can be typed on the layout. */
export function typeableWords(layout: LogicalLayout, words: readonly string[]): string[] {
  const can = canTypeOn(layout);
  return words.filter((word) => [...word].every((ch) => ch === '\r' || can(ch)));
}

/** The quotes whose every character can be typed on the layout. */
export function typeableQuotes(layout: LogicalLayout, quotes: readonly PracticeQuote[]): PracticeQuote[] {
  const can = canTypeOn(layout);
  return quotes.filter((quote) => [...quote.text].every((ch) => ch === '\r' || can(ch)));
}

/** The code snippets whose every character can be typed on the layout. */
export function typeableCodeSnippets(
  layout: LogicalLayout,
  snippets: readonly PracticeCodeSnippet[],
): PracticeCodeSnippet[] {
  const can = canTypeOn(layout);
  return snippets.filter((snippet) => [...snippet.text].every((ch) => ch === '\r' || can(ch)));
}
