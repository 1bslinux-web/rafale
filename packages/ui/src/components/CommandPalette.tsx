// CommandPalette.tsx — the Ctrl+K palette: a filterable, keyboard-first list of commands.
// Commands come from the app (modes, lessons, settings actions); this component only filters,
// navigates and runs them.
import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { filterCommands } from '../utils/commands';
import type { CommandItem } from '../utils/commands';
import type { Translator } from '../i18n/i18n';
import { Dialog } from './ui/Dialog';
import { Icon } from './ui/Icon';

export interface CommandPaletteProps {
  open: boolean;
  commands: readonly CommandItem[];
  onClose: () => void;
  t: Translator;
}

export function CommandPalette({ open, commands, onClose, t }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Map<number, HTMLLIElement>>(new Map());
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const listId = useId();
  const results = useMemo(() => filterCommands(commands, query), [commands, query]);
  const activeIndex = results.length === 0 ? -1 : Math.min(active, results.length - 1);
  const activeItem = activeIndex >= 0 ? results[activeIndex] : undefined;
  const activeId = activeItem !== undefined ? `${listId}-${activeItem.id}` : undefined;

  // A fresh palette starts with an empty query and the first command selected.
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActive(0);
    lastPointerRef.current = null;
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current.get(activeIndex)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeIndex]);

  const execute = (command: CommandItem) => {
    onClose();
    command.run();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index - 1 + results.length) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0) execute(results[activeIndex]!);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      ariaLabel={t('Command palette')}
      className="rf-palette"
      initialFocusRef={inputRef}
    >
      <div className="rf-palette-search">
        <Icon name="bolt" size={16} />
        <input
          ref={inputRef}
          className="rf-palette-input"
          type="text"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={results.length > 0 ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-label={t('Type a command or search')}
          placeholder={t('Type a command or search')}
          spellCheck={false}
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <kbd className="rf-palette-esc" aria-hidden="true">
          Esc
        </kbd>
      </div>

      {results.length === 0 ? (
        <p className="rf-palette-empty">{t('No matching commands.')}</p>
      ) : (
        <ul className="rf-palette-list" id={listId} role="listbox" aria-label={t('Commands')}>
          {results.map((command, index) => {
            const showGroup = index === 0 || results[index - 1]!.group !== command.group;
            const isActive = index === activeIndex;
            return (
              <Fragment key={command.id}>
                {showGroup && (
                  <li className="rf-palette-group" role="presentation">
                    {command.group}
                  </li>
                )}
                <li
                  ref={(el) => {
                    if (el !== null) optionRefs.current.set(index, el);
                    else optionRefs.current.delete(index);
                  }}
                  id={`${listId}-${command.id}`}
                  className={`rf-palette-option${isActive ? ' is-active' : ''}`}
                  role="option"
                  aria-selected={isActive}
                  onPointerMove={(e) => {
                    const prev = lastPointerRef.current;
                    if (prev !== null && prev.x === e.clientX && prev.y === e.clientY) return;
                    lastPointerRef.current = { x: e.clientX, y: e.clientY };
                    if (active !== index) setActive(index);
                  }}
                  onClick={() => execute(command)}
                >
                  <span className="rf-palette-icon" aria-hidden="true">
                    {command.icon !== undefined && <Icon name={command.icon} size={16} />}
                  </span>
                  <span className="rf-palette-label">{command.label}</span>
                  {command.hint !== undefined && <span className="rf-palette-hint">{command.hint}</span>}
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}

      <div className="rf-palette-foot" aria-hidden="true">
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        <span>{t('Navigate')}</span>
        <kbd>↵</kbd>
        <span>{t('Run')}</span>
        <kbd>Esc</kbd>
        <span>{t('Close')}</span>
      </div>
    </Dialog>
  );
}
