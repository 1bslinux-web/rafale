// commands.ts — the command palette model: command items plus accent-insensitive search and
// ranking, independent of React so it can be unit-tested.
import type { IconName } from '../components/ui/Icon';

export interface CommandItem {
  id: string;
  /** Group heading shown above the command (already translated). */
  group: string;
  /** Main label (already translated). */
  label: string;
  /** Optional right-hand hint, e.g. a course or shortcut. */
  hint?: string;
  /** Extra search words (not shown), e.g. synonyms. */
  keywords?: string;
  icon?: IconName;
  run: () => void;
}

const TURKISH_FOLDS: Readonly<Record<string, string>> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
};

/** Lower-cases and folds accents so "türkçe" matches "turkce" and "ı" matches "i". */
export function foldSearch(text: string): string {
  return text
    .toLocaleLowerCase('en-US')
    .replace(/[ışğüöç]/g, (ch) => TURKISH_FOLDS[ch] ?? ch)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** Lower is better: label prefix, word prefix, label substring, keywords, group. */
function tokenScore(token: string, command: CommandItem): number | null {
  const label = foldSearch(command.label);
  if (label.startsWith(token)) return 0;
  if (label.split(/\s+/).some((word) => word.startsWith(token))) return 1;
  if (label.includes(token)) return 2;
  if (command.keywords !== undefined && foldSearch(command.keywords).includes(token)) return 3;
  if (foldSearch(command.group).includes(token)) return 4;
  return null;
}

/**
 * Filters commands by a free-text query (every token must match label, keywords or group) and
 * ranks label prefixes before word prefixes, substring and keyword matches. An empty query
 * returns every command in its original order.
 */
export function filterCommands<T extends CommandItem>(commands: readonly T[], query: string): T[] {
  const tokens = foldSearch(query)
    .split(/\s+/)
    .filter((token) => token.length > 0);
  if (tokens.length === 0) return [...commands];
  const scored: { command: T; score: number; index: number }[] = [];
  commands.forEach((command, index) => {
    let score = 0;
    for (const token of tokens) {
      const value = tokenScore(token, command);
      if (value === null) return;
      score += value;
    }
    scored.push({ command, score, index });
  });
  scored.sort((a, b) => a.score - b.score || a.index - b.index);
  return scored.map((entry) => entry.command);
}
