// ComboHint.tsx — combination and dead key step badges for the target character.
// Example: TR-Q '$' → [AltGr] + [4]; FR-FR 'ê' → [^] → [e] (the active step is highlighted).
import { Fragment } from 'react';
import type { ComboStep, DeadComboStep, LogicalLayout } from '@rafale/core';
import { identityTranslator, type Translator } from '../i18n/i18n';

export type ComboSteps = readonly (ComboStep | DeadComboStep)[];

export interface ComboHintProps {
  steps: ComboSteps | null;
  /** Which step of a dead key sequence is highlighted (default 0). */
  activeStep?: number;
  layout: LogicalLayout;
  /** Physical platform style for modifier labels (Mac shows Option instead of AltGr). */
  platform?: 'windows' | 'mac';
  t?: Translator;
  className?: string;
}

function isDeadStep(step: ComboStep | DeadComboStep): step is DeadComboStep {
  return 'dead' in step && typeof step.dead === 'string';
}

function keyLabel(step: ComboStep | DeadComboStep, layout: LogicalLayout, t: Translator): string {
  if (isDeadStep(step)) return step.dead;
  const cap = layout.keys[step.key];
  const ch = cap?.normal;
  if (ch === undefined) return step.key;
  if (ch === ' ') return t('Space');
  if (ch === '\n' || ch === '\r') return 'Enter';
  if (ch === '\t') return 'Tab';
  return ch;
}

function modifierLabel(mod: 'shift' | 'altGr', platform?: 'windows' | 'mac'): string {
  if (mod === 'shift') return 'Shift';
  return platform === 'mac' ? 'Option' : 'AltGr';
}

export function ComboHint({ steps, activeStep = 0, layout, platform, t = identityTranslator, className }: ComboHintProps) {
  if (steps === null || steps.length === 0) return null;
  const clamped = Math.min(Math.max(activeStep, 0), steps.length - 1);

  return (
    <div
      className={`rf-combo${className ? ` ${className}` : ''}`}
      role="status"
      aria-live="polite"
      aria-label={t('Key combination')}
    >
      {steps.map((step, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span className="rf-combo-arrow" aria-hidden="true">
              →
            </span>
          )}
          <span
            className={`rf-combo-step${i === clamped ? ' rf-combo-step-active' : ''}`}
            data-step={i}
          >
            {step.modifiers.length > 0 && (
              <span className="rf-combo-mods">
                {step.modifiers.map((m, mi) => (
                  <Fragment key={m}>
                    {mi > 0 && <span className="rf-combo-plus">+</span>}
                    <span className="rf-combo-mod">{modifierLabel(m, platform)}</span>
                  </Fragment>
                ))}
                <span className="rf-combo-plus">+</span>
              </span>
            )}
            <span className={`rf-combo-key${isDeadStep(step) ? ' rf-combo-dead' : ''}`}>
              {keyLabel(step, layout, t)}
            </span>
          </span>
        </Fragment>
      ))}
    </div>
  );
}
