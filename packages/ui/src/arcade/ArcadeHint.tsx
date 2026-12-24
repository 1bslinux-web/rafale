// ArcadeHint.tsx — the line under the arena: how to type the next character when it needs more
// than one key, otherwise a short instruction.
import type { LogicalLayout } from '@rafale/core';
import { ComboHint } from '../components/ComboHint';
import { identityTranslator, type Translator } from '../i18n/i18n';
import type { PhysicalGeometry } from '../keyboards/types';
import type { ComboSteps } from '../keyboards/useKeyboardEngine';

export interface ArcadeHintProps {
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  combo: ComboSteps | null;
  activeStep: number;
  message: string;
  enabled: boolean;
  t?: Translator;
}

export function ArcadeHint({ layout, geometry, combo, activeStep, message, enabled, t = identityTranslator }: ArcadeHintProps) {
  const needsCombo =
    enabled && combo !== null && combo.some((step) => step.modifiers.length > 0 || 'dead' in step);
  return (
    <div className="rf-arcade-hint" aria-live="polite">
      {needsCombo ? (
        <ComboHint steps={combo} activeStep={activeStep} layout={layout} platform={geometry.options.platform} t={t} />
      ) : (
        message
      )}
    </div>
  );
}
