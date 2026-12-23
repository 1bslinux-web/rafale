// combo.ts — how a character is typed on a layout, as plain text: "AltGr + Q", "^ then e".
import { resolveCharacter } from '@rafale/core';
import type { ComboStep, DeadComboStep, LogicalLayout } from '@rafale/core';
import type { Translator } from '../i18n/i18n';

function stepKey(step: ComboStep | DeadComboStep, layout: LogicalLayout, t: Translator): string {
  if ('dead' in step && typeof step.dead === 'string') return step.dead;
  const ch = layout.keys[step.key]?.normal;
  if (ch === undefined) return step.key;
  if (ch === ' ') return t('Space');
  if (ch === '\n' || ch === '\r') return 'Enter';
  return ch.toUpperCase() === ch ? ch : ch.toUpperCase();
}

/** Readable key combination, or null when the character is a single plain key (or not on the layout). */
export function comboText(
  layout: LogicalLayout,
  ch: string,
  t: Translator,
  platform?: 'windows' | 'mac',
): string | null {
  const steps = resolveCharacter(layout, ch);
  if (steps === null || steps.length === 0) return null;
  const plain = steps.length === 1 && steps[0]!.modifiers.length === 0 && !('dead' in steps[0]!);
  if (plain) return null;
  const altLabel = platform === 'mac' ? 'Option' : 'AltGr';
  return steps
    .map((step) =>
      [...step.modifiers.map((m) => (m === 'shift' ? 'Shift' : altLabel)), stepKey(step, layout, t)].join(' + '),
    )
    .join(` ${t('then')} `);
}

/** How a character is shown on its own: visible marks for space and line break. */
export function charLabel(ch: string, t: Translator): string {
  if (ch === ' ') return t('Space');
  if (ch === '\n') return 'Enter';
  return ch;
}
