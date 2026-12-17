// HintBar.tsx — slim bar between the lesson text and the keyboard: the session state message
// and the home position of the fingers on the selected layout.
import type { LessonState } from '@rafale/core';
import type { Translator } from '../i18n/i18n';

export interface HintBarProps {
  state: LessonState;
  idleHint?: string;
  pausedHint?: string;
  /** The 8 home row characters of the layout: left hand first, then right hand. */
  homeChars: readonly string[];
  t: Translator;
}

export function HintBar({ state, idleHint, pausedHint, homeChars, t }: HintBarProps) {
  const stateText = state === 'idle' ? idleHint : state === 'paused' ? pausedHint : undefined;
  const left = homeChars.slice(0, 4);
  const right = homeChars.slice(4, 8);
  return (
    <div className="rf-hintbar">
      {stateText !== undefined && <span className="rf-hintbar-state">{t(stateText)}</span>}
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
