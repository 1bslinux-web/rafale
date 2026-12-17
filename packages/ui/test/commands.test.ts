import { describe, expect, it, vi } from 'vitest';
import { filterCommands, foldSearch } from '../src/utils/commands';
import type { CommandItem } from '../src/utils/commands';

function cmd(id: string, group: string, label: string, extra: Partial<CommandItem> = {}): CommandItem {
  return { id, group, label, run: vi.fn(), ...extra };
}

const COMMANDS: CommandItem[] = [
  cmd('go:training', 'Go to', 'Training'),
  cmd('go:flow', 'Go to', 'Flow', { keywords: 'test hız' }),
  cmd('go:progress', 'Go to', 'Progress'),
  cmd('act:settings', 'Actions', 'Open settings'),
  cmd('act:keyboard', 'Actions', 'Select keyboard', { keywords: 'layout düzen' }),
  cmd('act:mute', 'Actions', 'Toggle mute'),
  cmd('lesson:home:1', 'Lessons', '1. Home row — 1 · New keys: a s'),
];

describe('foldSearch', () => {
  it('lowercases and folds accents, including Turkish letters', () => {
    expect(foldSearch('Türkçe ŞİŞ')).toBe('turkce sis');
    expect(foldSearch('İıĞğÜüÖöÇç')).toBe('iigguuoocc');
    expect(foldSearch('  Flow  ')).toBe('flow');
  });
});

describe('filterCommands', () => {
  it('returns every command in order for an empty query', () => {
    expect(filterCommands(COMMANDS, '   ').map((c) => c.id)).toEqual(COMMANDS.map((c) => c.id));
  });

  it('matches label, keywords and group case- and accent-insensitively', () => {
    expect(filterCommands(COMMANDS, 'progres').map((c) => c.id)).toEqual(['go:progress']);
    expect(filterCommands(COMMANDS, 'duzen').map((c) => c.id)).toEqual(['act:keyboard']);
    expect(filterCommands(COMMANDS, 'hız').map((c) => c.id)).toEqual(['go:flow']);
    expect(filterCommands(COMMANDS, 'actions').map((c) => c.id)).toEqual([
      'act:settings',
      'act:keyboard',
      'act:mute',
    ]);
  });

  it('requires every token to match and ranks label prefixes before word and substring matches', () => {
    expect(filterCommands(COMMANDS, 'open set').map((c) => c.id)).toEqual(['act:settings']);
    const contains = cmd('contains', 'Go to', 'Start flow');
    const prefix = cmd('prefix', 'Go to', 'Flow');
    expect(filterCommands([contains, prefix], 'flow').map((c) => c.id)).toEqual(['prefix', 'contains']);
  });

  it('returns nothing when no command matches', () => {
    expect(filterCommands(COMMANDS, 'zzzz')).toEqual([]);
  });
});
