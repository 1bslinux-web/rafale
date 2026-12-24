// HintBar.tsx — slim bar between the lesson text and the keyboard: the session state message, the
// key combination of the next character and the home position on the selected layout. Its height
// never changes, so the keyboard below stays where it is while you type.
import type { ReactNode } from 'react';
import type { LessonState } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import { CapsLockBadge } from './CapsLockBadge';

export interface HintBarProps {
  state: LessonState;
  idleHint?: string;
  pausedHint?: string;
  capsLock?: boolean;
  /** The 8 home row characters of the layout: left hand first, then right hand. */
  homeChars: readonly string[];
  /** How to type the next character, when it takes more than one key. */
  combo?: ReactNode;
  t: Translator;
}

export function HintBar({ state, idleHint, pausedHint, capsLock = false, homeChars, combo, t }: HintBarProps) {
  const stateText = state === 'idle' ? idleHint : state === 'paused' ? pausedHint : undefined;
  const left = homeChars.slice(0, 4);
  const right = homeChars.slice(4, 8);
  return (
    <div className="rf-hintbar">
      {stateText !== undefined && <span className="rf-hintbar-state">{t(stateText)}</span>}
      {combo}
      <CapsLockBadge active={capsLock} t={t} />
      <span className="rf-hintbar-home">
        <span className="rf-hintbar-home-label">{t('Home position')}</span>
        <span className="rf-hintbar-keys" dir="ltr">
          {left.map((c, i) => (
            <kbd key={`l${i}`}>{c}</kbd>
          ))}
          <span className="rf-hintbar-gap" aria-hidden="true" />
          {right.map((c, i) => (
            <kbd key={`r${i}`}>{c}</kbd>
          ))}
        </span>
      </span>
    </div>
  );
}
