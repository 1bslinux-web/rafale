// FirstRunCard.tsx — first-run card in 4 steps (language → keyboard layout → mode → start).
// The card opens in English and asks for the interface language first; "Don't show again" is
// stored in settings.onboardingDismissed (by the app).
import { useId, useState } from 'react';
import type { CSSProperties } from 'react';
import { LOCALE_IDS, localeLabel, msg } from '../i18n/i18n';
import type { LocaleId, Translator } from '../i18n/i18n';
import type { ModeId } from '../settings';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Icon } from './ui/Icon';
import type { IconName } from './ui/Icon';

export interface FirstRunCardProps {
  open: boolean;
  /** Full name of the current layout (e.g. "Français (Suisse - QWERTZ)"). */
  keyboardLabel: string;
  mode: ModeId;
  /** Interface language in use; the language step shows it as selected. */
  locale: LocaleId;
  onLocaleChange: (locale: LocaleId) => void;
  onModeChange: (mode: ModeId) => void;
  onChooseKeyboard: () => void;
  /** "Start": when dontShowAgain is true the caller stores the setting. */
  onFinish: (dontShowAgain: boolean) => void;
  /** Escape, backdrop or close: hide for this session only (nothing stored). */
  onClose: () => void;
  t: Translator;
}

const STEPS = [msg('1 Language'), msg('2 Keyboard layout'), msg('3 Mode'), msg('4 Start')];
const STEP_TITLES = [
  msg('Choose your language'),
  msg('Keyboard layout'),
  msg('Choose a mode'),
  msg('Ready to type'),
];

const MODE_OPTIONS: readonly {
  id: ModeId;
  label: string;
  description: string;
  icon: IconName;
  color: string;
}[] = [
  { id: 'training', label: msg('Training'), description: msg('Training mode: follow structured lessons.'), icon: 'target', color: 'var(--mode-training)' },
  { id: 'flow', label: msg('Flow'), description: msg('Flow mode: free typing tests.'), icon: 'flow', color: 'var(--mode-flow)' },
  { id: 'survival', label: msg('Survival'), description: msg('Survival: every clean word buys time on the clock.'), icon: 'stopwatch', color: 'var(--mode-survival)' },
  { id: 'zen', label: msg('Zen'), description: msg('Zen: no clock, no score, just typing.'), icon: 'zen', color: 'var(--mode-zen)' },
  { id: 'arcade', label: msg('Arcade'), description: msg('Arcade mode: defend the base by typing.'), icon: 'ship', color: 'var(--mode-arcade)' },
];

const STEP_ICONS: readonly IconName[] = ['globe', 'keyboard', 'target', 'bolt'];

export function FirstRunCard({
  open,
  keyboardLabel,
  mode,
  locale,
  onLocaleChange,
  onModeChange,
  onChooseKeyboard,
  onFinish,
  onClose,
  t,
}: FirstRunCardProps) {
  const [step, setStep] = useState(0);
  const [dontShow, setDontShow] = useState(false);
  const info = MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0]!;
  const descBase = useId();
  const stepTitle = STEP_TITLES[step]!;

  return (
    <Dialog open={open} onClose={onClose} ariaLabel={t('Welcome to Rafale')} className="rf-onboard">
      <div className="rf-onboard-head">
        <div className="rf-onboard-steps" aria-label={t('Getting started')}>
          {STEPS.map((s, i) => (
            <span
              key={s}
              className={`rf-onboard-step${i === step ? ' is-active' : ''}${i < step ? ' is-done' : ''}`}
              aria-current={i === step ? 'step' : undefined}
            >
              {t(s)}
            </span>
          ))}
        </div>
        <Button variant="icon" onClick={onClose} aria-label={t('Close')}>
          <Icon name="close" />
        </Button>
      </div>

      <section className="rf-onboard-body" aria-label={t(STEPS[step]!)}>
        <div className="rf-onboard-hero">
          <span className="rf-onboard-badge" aria-hidden="true">
            <Icon name={step === 2 ? info.icon : STEP_ICONS[step]!} size={24} />
          </span>
          <h2>{t(stepTitle)}</h2>
        </div>
        {step === 0 && (
          <div className="rf-onboard-modes rf-onboard-langs" role="group" aria-label={t('Language')}>
            {LOCALE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className={`rf-onboard-mode${locale === id ? ' is-active' : ''}`}
                aria-pressed={locale === id}
                onClick={() => onLocaleChange(id)}
              >
                <b>{localeLabel(id)}</b>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <>
            <p className="rf-onboard-label">{t('Current keyboard')}</p>
            <p className="rf-onboard-keyboard">{keyboardLabel}</p>
            <div className="rf-onboard-row">
              <Button onClick={onChooseKeyboard}>{t('Select keyboard')}</Button>
            </div>
            <p className="rf-onboard-hint">{t('You can change it later from the side rail.')}</p>
          </>
        )}

        {step === 2 && (
          <div className="rf-onboard-modes" role="group" aria-label={t('Mode')}>
            {MODE_OPTIONS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`rf-onboard-mode${mode === m.id ? ' is-active' : ''}`}
                style={{ ['--tab-color' as string]: m.color } as CSSProperties}
                aria-pressed={mode === m.id}
                aria-label={t(m.label)}
                aria-describedby={`${descBase}-${m.id}`}
                onClick={() => onModeChange(m.id)}
              >
                <span className="rf-onboard-mode-icon" aria-hidden="true">
                  <Icon name={m.icon} size={20} />
                </span>
                <b aria-hidden="true">{t(m.label)}</b>
                <span id={`${descBase}-${m.id}`}>{t(m.description)}</span>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <>
            <p className="rf-onboard-summary">
              {keyboardLabel} · {t(info.label)}
            </p>
            <label className="rf-field rf-field-check rf-onboard-check">
              <input
                type="checkbox"
                checked={dontShow}
                onChange={(e) => setDontShow(e.target.checked)}
              />
              <span>{t("Don't show again")}</span>
            </label>
          </>
        )}
      </section>

      <div className="rf-onboard-actions">
        {step > 0 ? (
          <Button onClick={() => setStep((s) => Math.max(0, s - 1))}>{t('Back')}</Button>
        ) : (
          <span />
        )}
        {step < STEPS.length - 1 ? (
          <Button variant="primary" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            {t('Next')}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => onFinish(dontShow)}>
            {t('Start')}
          </Button>
        )}
      </div>
    </Dialog>
  );
}
