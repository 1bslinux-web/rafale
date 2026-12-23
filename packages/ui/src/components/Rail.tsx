// Rail.tsx — the program's side rail: the logo, the modes as a vertical tab list (arrow keys
// move between them), Progress, the keyboard layout and the settings.
import { useCallback } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { colon, type Translator } from '../i18n/i18n';
import { Icon } from './ui/Icon';
import type { IconName } from './ui/Icon';

export interface RailItem<Id extends string> {
  id: Id;
  label: string;
  icon: IconName;
  /** Accent colour of the item (CSS value). */
  color: string;
}

export interface RailProps<Id extends string> {
  items: readonly RailItem<Id>[];
  /** Items after a separator, still part of the tab list (Progress). */
  extraItems?: readonly RailItem<Id>[];
  active: Id;
  /** `byKeyboard` is true when the change came from the arrow keys. */
  onSelect: (id: Id, byKeyboard: boolean) => void;
  keyboardCode: string;
  keyboardName: string;
  onKeyboard: () => void;
  onSettings: () => void;
  /** Opens the copy desk (your own text). */
  onText?: () => void;
  t: Translator;
  logo?: ReactNode;
}

export function railTabId(id: string): string {
  return `rf-mode-${id}`;
}

export function Rail<Id extends string>({
  items,
  extraItems = [],
  active,
  onSelect,
  keyboardCode,
  keyboardName,
  onKeyboard,
  onSettings,
  onText,
  t,
  logo,
}: RailProps<Id>) {
  const all = [...items, ...extraItems];
  const handleKeys = useCallback(
    (e: ReactKeyboardEvent<HTMLElement>) => {
      const i = all.findIndex((m) => m.id === active);
      if (i < 0) return;
      let next = -1;
      if (e.key === 'ArrowDown') next = (i + 1) % all.length;
      else if (e.key === 'ArrowUp') next = (i - 1 + all.length) % all.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = all.length - 1;
      if (next < 0) return;
      e.preventDefault();
      const target = all[next]!;
      onSelect(target.id, true);
      // Keep focus in the rail once the new mode has mounted.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => document.getElementById(railTabId(target.id))?.focus());
      });
    },
    [all, active, onSelect],
  );

  const renderItem = (m: RailItem<Id>) => {
    const selected = m.id === active;
    return (
      <button
        key={m.id}
        id={railTabId(m.id)}
        type="button"
        role="tab"
        className={`rf-rail-item${selected ? ' is-active' : ''}`}
        aria-selected={selected}
        tabIndex={selected ? 0 : -1}
        style={{ ['--item' as string]: m.color }}
        onClick={() => onSelect(m.id, false)}
      >
        <Icon name={m.icon} size={22} />
        <span>{t(m.label)}</span>
      </button>
    );
  };

  return (
    <nav className="rf-rail" aria-label={t('Rafale')}>
      {logo !== undefined && <div className="rf-rail-logo">{logo}</div>}
      <div
        className="rf-rail-modes"
        role="tablist"
        aria-label={t('Modes')}
        aria-orientation="vertical"
        onKeyDown={handleKeys}
      >
        {items.map(renderItem)}
        {extraItems.length > 0 && <span className="rf-rail-sep" role="presentation" />}
        {extraItems.map(renderItem)}
      </div>
      <span className="rf-rail-spacer" />
      <div className="rf-rail-tools">
        {onText !== undefined && (
          <button type="button" className="rf-rail-item" onClick={onText} title={t('Paste or drop a text file here')}>
            <Icon name="file" size={22} />
            <span>{t('Your text')}</span>
          </button>
        )}
        <button
          type="button"
          className="rf-rail-item"
          onClick={onKeyboard}
          aria-label={`${t('Select keyboard')}${colon(t)}${keyboardName}`}
          title={keyboardName}
        >
          <Icon name="keyboard" size={22} />
          <span className="rf-rail-code">{keyboardCode}</span>
        </button>
        <button type="button" className="rf-rail-item" onClick={onSettings} aria-label={t('Settings')}>
          <Icon name="settings" size={22} />
          <span>{t('Settings')}</span>
        </button>
      </div>
    </nav>
  );
}
