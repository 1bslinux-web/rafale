// SettingsDrawer.tsx — grouped settings: general, training, sound and appearance.
// Built on the shared Dialog (Escape, backdrop click, focus trap, focus return). The keyboard
// layout is chosen from the header's keyboard picker.
import type { ErrorMode } from '@rafale/core';
import { LOCALE_IDS, localeLabel } from '../i18n/i18n';
import type { LocaleId, Translator } from '../i18n/i18n';
import { DAILY_GOALS, FONT_SCALES, KEY_SOUND_PROFILES, METRONOME_WPMS, SPEED_UNITS } from '../settings';
import type { AppSettings, DailyGoalMin, EffectsMode, FontScale, KeySoundProfile, MetronomeWpm, SpeedUnit } from '../settings';
import { THEME_IDS, THEME_LABELS } from '../themes/tokens';
import type { ThemeId } from '../themes/tokens';
import { formatSpeed, speedUnitLabel } from '../utils/format';
import { UpdatePanel } from './UpdatePanel';
import type { UpdatePanelProps } from './UpdatePanel';
import { Dialog } from './ui/Dialog';
import { Icon } from './ui/Icon';

export interface SettingsDrawerProps {
  open: boolean;
  settings: AppSettings;
  onChange: (patch: Partial<AppSettings>) => void;
  onClose: () => void;
  t: Translator;
  /** "Test sound" button in the sound group. */
  onTestSound?: () => void;
  /** Show the system-keyboard switch; only the desktop app can follow the OS layout. */
  nativeKeyboard?: boolean;
  /** Updates section; only the desktop app can check and install a new version. */
  updates?: UpdatePanelProps;
}

export function SettingsDrawer({ open, settings, onChange, onClose, t, onTestSound, nativeKeyboard, updates }: SettingsDrawerProps) {
  return (
    <Dialog open={open} onClose={onClose} ariaLabel={t('Settings')} className="rf-drawer" overlayClassName="rf-drawer-overlay">
      <div className="rf-drawer-head">
        <h2>{t('Settings')}</h2>
        <button type="button" className="rf-btn rf-btn-icon" onClick={onClose} aria-label={t('Close')}>
          <Icon name="close" />
        </button>
      </div>

      <div className="rf-drawer-body">
        <section className="rf-settings-group" aria-label={t('General')}>
          <h3 className="rf-settings-title">{t('General')}</h3>
          <label className="rf-field">
            <span>{t('Language')}</span>
            <select value={settings.locale} onChange={(e) => onChange({ locale: e.target.value as LocaleId })}>
              {LOCALE_IDS.map((id) => (
                <option key={id} value={id}>
                  {localeLabel(id)}
                </option>
              ))}
            </select>
          </label>

          {nativeKeyboard === true && (
            <label className="rf-field rf-field-check">
              <input
                type="checkbox"
                checked={settings.keyboardAuto}
                onChange={(e) => onChange({ keyboardAuto: e.target.checked })}
              />
              <span>{t('Follow the system keyboard layout')}</span>
            </label>
          )}

          <label className="rf-field">
            <span>{t('Speed unit')}</span>
            <select value={settings.speedUnit} onChange={(e) => onChange({ speedUnit: e.target.value as SpeedUnit })}>
              {SPEED_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {unit === 'wpm' ? t('Words per minute') : t('Characters per minute')} ({speedUnitLabel(unit)})
                </option>
              ))}
            </select>
          </label>

          <label className="rf-field">
            <span>{t('Daily goal')}</span>
            <select
              value={String(settings.dailyGoalMin)}
              onChange={(e) => onChange({ dailyGoalMin: Number(e.target.value) as DailyGoalMin })}
            >
              {DAILY_GOALS.map((m) => (
                <option key={m} value={String(m)}>
                  {m === 0 ? t('Off') : `${m} ${t('min')}`}
                </option>
              ))}
            </select>
          </label>
        </section>

        <section className="rf-settings-group" aria-label={t('Training')}>
          <h3 className="rf-settings-title">{t('Training')}</h3>
          <label className="rf-field">
            <span>{t('On a wrong key')}</span>
            <select value={settings.errorMode} onChange={(e) => onChange({ errorMode: e.target.value as ErrorMode })}>
              <option value="stop">{t('Wait for the right key')}</option>
              <option value="advance">{t('Mark it and continue')}</option>
            </select>
          </label>

          <label className="rf-field rf-field-check">
            <input type="checkbox" checked={settings.backspace} onChange={(e) => onChange({ backspace: e.target.checked })} />
            <span>{t('Allow backspace')}</span>
          </label>

          <label className="rf-field rf-field-check">
            <input type="checkbox" checked={settings.ghost} onChange={(e) => onChange({ ghost: e.target.checked })} />
            <span>{t('Race the ghost of your best run')}</span>
          </label>
        </section>

        <section className="rf-settings-group" aria-label={t('Sound')}>
          <h3 className="rf-settings-title">{t('Sound')}</h3>
          <label className="rf-field">
            <span>
              {t('Volume')} ({Math.round(settings.volume * 100)}%)
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.volume * 100)}
              style={{ ['--fill' as string]: `${Math.round(settings.volume * 100)}%` }}
              onChange={(e) => onChange({ volume: Number(e.target.value) / 100 })}
            />
          </label>

          <label className="rf-field rf-field-check">
            <input type="checkbox" checked={settings.keySounds} onChange={(e) => onChange({ keySounds: e.target.checked })} />
            <span>{t('Key sounds')}</span>
          </label>

          <label className="rf-field">
            <span>{t('Key sound')}</span>
            <select
              value={settings.keySoundProfile}
              disabled={!settings.keySounds}
              onChange={(e) => onChange({ keySoundProfile: e.target.value as KeySoundProfile })}
            >
              {KEY_SOUND_PROFILES.map((p) => (
                <option key={p} value={p}>
                  {p === 'soft' ? t('Soft') : p === 'thock' ? t('Thock') : t('Clicky')}
                </option>
              ))}
            </select>
          </label>

          <label className="rf-field">
            <span>{t('Metronome')}</span>
            <select
              value={String(settings.metronomeWpm)}
              onChange={(e) => onChange({ metronomeWpm: Number(e.target.value) as MetronomeWpm })}
            >
              {METRONOME_WPMS.map((w) => (
                <option key={w} value={String(w)}>
                  {w === 0 ? t('Off') : `${formatSpeed(w, settings.speedUnit)} ${speedUnitLabel(settings.speedUnit)}`}
                </option>
              ))}
            </select>
          </label>

          <label className="rf-field rf-field-check">
            <input type="checkbox" checked={settings.muted} onChange={(e) => onChange({ muted: e.target.checked })} />
            <span>{t('Mute')}</span>
          </label>

          {onTestSound !== undefined && (
            <button type="button" className="rf-btn rf-settings-test" onClick={onTestSound}>
              <Icon name="volume" size={16} />
              {t('Test sound')}
            </button>
          )}
        </section>

        <section className="rf-settings-group" aria-label={t('Appearance')}>
          <h3 className="rf-settings-title">{t('Appearance')}</h3>
          <label className="rf-field">
            <span>{t('Theme')}</span>
            <select value={settings.theme} onChange={(e) => onChange({ theme: e.target.value as ThemeId })}>
              {THEME_IDS.map((id) => (
                <option key={id} value={id}>
                  {t(THEME_LABELS[id])}
                </option>
              ))}
            </select>
          </label>

          <label className="rf-field">
            <span>{t('Text size')}</span>
            <select
              value={String(settings.fontScale)}
              onChange={(e) => onChange({ fontScale: Number(e.target.value) as FontScale })}
            >
              {FONT_SCALES.map((scale) => (
                <option key={scale} value={String(scale)}>
                  {scale === 0.9 ? t('Small') : scale === 1 ? t('Default') : scale === 1.15 ? t('Large') : t('Extra large')}
                </option>
              ))}
            </select>
          </label>

          <label className="rf-field rf-field-check">
            <input
              type="checkbox"
              checked={settings.modePrefs.focusMode}
              onChange={(e) => onChange({ modePrefs: { ...settings.modePrefs, focusMode: e.target.checked } })}
            />
            <span>{t('Dim the rail while typing')}</span>
          </label>

          <label className="rf-field rf-field-check">
            <input type="checkbox" checked={settings.handGuide} onChange={(e) => onChange({ handGuide: e.target.checked })} />
            <span>{t('Hand guide')}</span>
          </label>

          <label className="rf-field rf-field-check">
            <input
              type="checkbox"
              checked={settings.fingerColors}
              onChange={(e) => onChange({ fingerColors: e.target.checked })}
            />
            <span>{t('Finger zone colors')}</span>
          </label>

          <label className="rf-field">
            <span>{t('Speed effects in Survival')}</span>
            <select
              value={settings.survivalEffects}
              onChange={(e) => onChange({ survivalEffects: e.target.value as EffectsMode })}
            >
              <option value="auto">{t('Follow the system')}</option>
              <option value="on">{t('Always on')}</option>
              <option value="off">{t('Off')}</option>
            </select>
          </label>
          <p className="rf-field-hint">{t('Bloom, fisheye, a heartbeat and streaks that grow with your speed. Following the system turns them off when Windows animation effects are off.')}</p>
        </section>

        {updates !== undefined && <UpdatePanel {...updates} />}
      </div>
    </Dialog>
  );
}
