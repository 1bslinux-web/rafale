// MiniKeyboardDock.tsx — collapsible compact virtual keyboard (SmartKeyboard) with combination highlight.
import type { LogicalLayout } from '@rafale/core';
import { SmartKeyboard } from '../components/SmartKeyboard';
import { Icon } from '../components/ui/Icon';
import { identityTranslator, type Translator } from '../i18n/i18n';
import type { PhysicalGeometry } from '../keyboards/types';
import type { ComboSteps } from '../keyboards/useKeyboardEngine';

export interface MiniKeyboardDockProps {
  layout: LogicalLayout;
  geometry: PhysicalGeometry;
  combo: ComboSteps | null;
  activeStep: number;
  open: boolean;
  onToggle: () => void;
  t?: Translator;
}

export function MiniKeyboardDock({
  layout,
  geometry,
  combo,
  activeStep,
  open,
  onToggle,
  t = identityTranslator,
}: MiniKeyboardDockProps) {
  return (
    <div className="rf-flow-minidock">
      <button
        type="button"
        className="rf-btn rf-flow-minidock-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Icon name="keyboard" size={16} />
        {t('Keyboard')}
      </button>
      {open && (
        <div className="rf-flow-minidock-body">
          <SmartKeyboard
            layout={layout}
            geometry={geometry}
            combo={combo}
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
