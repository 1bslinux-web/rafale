import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CommandPalette } from '../src/components/CommandPalette';
import { identityTranslator as t } from '../src/i18n/i18n';
import type { CommandItem } from '../src/utils/commands';

function makeCommands() {
  const runFlow = vi.fn();
  const runSettings = vi.fn();
  const runLesson = vi.fn();
  const commands: CommandItem[] = [
    { id: 'go:flow', group: 'Go to', label: 'Flow', icon: 'flow', run: runFlow },
    { id: 'go:training', group: 'Go to', label: 'Training', icon: 'target', run: vi.fn() },
    { id: 'act:settings', group: 'Actions', label: 'Open settings', icon: 'settings', run: runSettings },
    { id: 'lesson:home:1', group: 'Lessons', label: '1. Home row — 1 · New keys: a s', run: runLesson },
  ];
  return { commands, runFlow, runSettings, runLesson };
}

const SEARCH = 'Type a command or search';

describe('CommandPalette', () => {
  it('lists grouped commands with the first active and filters as you type', () => {
    const { commands } = makeCommands();
    render(<CommandPalette open commands={commands} onClose={vi.fn()} t={t} />);
    const input = screen.getByRole('combobox', { name: SEARCH }) as HTMLInputElement;
    expect(document.activeElement).toBe(input);
    expect(screen.getByRole('listbox', { name: 'Commands' })).toBeTruthy();
    expect(screen.getAllByRole('option')).toHaveLength(4);
    expect(screen.getByRole('option', { name: /Flow/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText('Go to').length).toBe(1);

    fireEvent.change(input, { target: { value: 'settings' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: /Open settings/ }).getAttribute('aria-selected')).toBe('true');
  });

  it('moves with the arrow keys, wraps around and runs the active command with Enter', () => {
    const { commands, runSettings, runFlow } = makeCommands();
    const onClose = vi.fn();
    render(<CommandPalette open commands={commands} onClose={onClose} t={t} />);
    const input = screen.getByRole('combobox', { name: SEARCH });

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(screen.getByRole('option', { name: /New keys/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: /Flow/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: /Open settings/ }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(runSettings).toHaveBeenCalledTimes(1);
    expect(runFlow).not.toHaveBeenCalled();
  });

  it('runs a clicked command and resets the query when reopened', () => {
    const { commands, runFlow } = makeCommands();
    const onClose = vi.fn();
    const { rerender } = render(<CommandPalette open commands={commands} onClose={onClose} t={t} />);
    const input = screen.getByRole('combobox', { name: SEARCH }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'flo' } });
    fireEvent.click(screen.getByRole('option', { name: /Flow/ }));
    expect(runFlow).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalled();

    rerender(<CommandPalette open={false} commands={commands} onClose={onClose} t={t} />);
    rerender(<CommandPalette open commands={commands} onClose={onClose} t={t} />);
    expect((screen.getByRole('combobox', { name: SEARCH }) as HTMLInputElement).value).toBe('');
  });

  it('shows a message when nothing matches and runs nothing on Enter', () => {
    const { commands } = makeCommands();
    const onClose = vi.fn();
    render(<CommandPalette open commands={commands} onClose={onClose} t={t} />);
    const input = screen.getByRole('combobox', { name: SEARCH });
    fireEvent.change(input, { target: { value: 'zzzz' } });
    expect(screen.getByText('No matching commands.')).toBeTruthy();
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('renders nothing while closed', () => {
    const { commands } = makeCommands();
    render(<CommandPalette open={false} commands={commands} onClose={vi.fn()} t={t} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
