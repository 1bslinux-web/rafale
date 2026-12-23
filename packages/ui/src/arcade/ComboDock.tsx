// ComboDock.tsx — Arcade bottom dock: combination hint for the locked word and mini keyboard.
import type { LogicalLayout } from '@rafale/core';
import { ComboHint } from '../components/ComboHint';
import { SmartKeyboard } from '../components/SmartKeyboard';
import { Icon } from '../components/ui/Icon';
import { identityTranslator, type Translator } from '../i18n/i18n';
import type { PhysicalGeometry } from '../keyboards/types';
import type { ComboSteps } from '../keyboards/useKeyboardEngine';

export interface ComboDockProps {
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  combo: ComboSteps | null;
  activeStep: number;
  message: string;
  hintsEnabled: boolean;
  keyboardOpen: boolean;
  onToggleKeyboard: () => void;
  t?: Translator;
}

export function ComboDock({
  layout,
  geometry,
  combo,
  activeStep,
  message,
  hintsEnabled,
  keyboardOpen,
  onToggleKeyboard,
  t = identityTranslator,
}: ComboDockProps) {
  const needsCombo =
    hintsEnabled &&
    combo !== null &&
    combo.some((step) => step.modifiers.length > 0 || 'dead' in step);

  return (
    <div className="rf-arcade-dock">
      <div className="rf-arcade-dock-row">
        <div className="rf-arcade-hint" aria-live="polite">
          {needsCombo ? (
            <ComboHint steps={combo} activeStep={activeStep} layout={layout} platform={geometry.options.platform} t={t} />
          ) : (
            <span className="rf-arcade-hint-text">{message}</span>
          )}
        </div>
        <button
          type="button"
          className="rf-btn rf-flow-minidock-toggle"
          aria-expanded={keyboardOpen}
          onClick={onToggleKeyboard}
        >
          <Icon name="keyboard" size={16} />
          {t('Keyboard')}
        </button>
      </div>
      {keyboardOpen && (
        <div className="rf-arcade-minikbd">
          <SmartKeyboard
            layout={layout}
            geometry={geometry}
            combo={hintsEnabled ? combo : null}
            activeStep={activeStep}
            compact
            showHands={false}
            t={t}
          />
        </div>
      )}
    </div>
  );
}
