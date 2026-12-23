// UpdatePanel.tsx — the Settings section that checks the update endpoint and installs a
// newer version. Check, install and restart are injected, so the panel stays testable and
// the desktop shell owns the Tauri plugins.
import { useState } from 'react';
import { colon, type Translator } from '../i18n/i18n';
import { Icon } from './ui/Icon';

/** The update announced by the endpoint. */
export interface UpdateInfo {
  version: string;
  notes?: string;
  date?: string;
}

export interface UpdatePanelProps {
  currentVersion: string;
  /** Resolves the offered update, or null when the app is current. */
  check: () => Promise<UpdateInfo | null>;
  /** Downloads and installs the update; onProgress receives 0..1 (null when the size is unknown). */
  install: (info: UpdateInfo, onProgress: (fraction: number | null) => void) => Promise<void>;
  /** Starts the app again into the newly installed version. */
  restart: () => Promise<void>;
  t: Translator;
}

type Phase =
  | { name: 'idle' }
  | { name: 'checking' }
  | { name: 'current' }
  | { name: 'available'; info: UpdateInfo }
  | { name: 'downloading'; info: UpdateInfo; progress: number | null }
  | { name: 'ready'; info: UpdateInfo }
  | { name: 'error'; during: 'check' | 'install' };

export function UpdatePanel({ currentVersion, check, install, restart, t }: UpdatePanelProps) {
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  const onCheck = async () => {
    setPhase({ name: 'checking' });
    try {
      const info = await check();
      setPhase(info === null ? { name: 'current' } : { name: 'available', info });
    } catch {
      setPhase({ name: 'error', during: 'check' });
    }
  };

  const onInstall = async (info: UpdateInfo) => {
    setPhase({ name: 'downloading', info, progress: null });
    try {
      await install(info, (progress) =>
        setPhase((current) =>
          current.name === 'downloading' && current.info.version === info.version
            ? { ...current, progress }
            : current,
        ),
      );
      setPhase({ name: 'ready', info });
    } catch {
      setPhase({ name: 'error', during: 'install' });
    }
  };

  const onRestart = async () => {
    try {
      await restart();
    } catch {
      setPhase({ name: 'error', during: 'install' });
    }
  };

  const checkButton = (
    <button type="button" className="rf-btn rf-settings-test rf-updates-action" onClick={() => void onCheck()}>
      <Icon name="restart" size={16} />
      {t('Check for updates')}
    </button>
  );

  return (
    <section className="rf-settings-group rf-updates" aria-label={t('Updates')}>
      <h3 className="rf-settings-title">{t('Updates')}</h3>
      <p className="rf-field-hint">{t('Your history and settings are kept when updating.')}</p>
      <p className="rf-updates-version">
        {t('Version')} <strong>{currentVersion}</strong>
      </p>

      {phase.name === 'idle' && checkButton}

      {phase.name === 'checking' && (
        <p role="status" className="rf-updates-status">
          {t('Checking…')}
        </p>
      )}

      {phase.name === 'current' && (
        <>
          <p role="status" className="rf-updates-status rf-updates-ok">
            {t('You are up to date')}
          </p>
          {checkButton}
        </>
      )}

      {phase.name === 'available' && (
        <>
          <p role="status" className="rf-updates-status">
            {t('Update available')}{colon(t)}<strong>v{phase.info.version}</strong>
          </p>
          <button
            type="button"
            className="rf-btn rf-btn-primary rf-updates-action"
            onClick={() => void onInstall(phase.info)}
          >
            {t('Download and install')}
          </button>
        </>
      )}

      {phase.name === 'downloading' && (
        <>
          <p role="status" className="rf-updates-status">
            {t('Downloading…')}
            {phase.progress !== null ? ` ${Math.round(phase.progress * 100)}%` : ''}
          </p>
          <progress
            className="rf-updates-bar"
            max={1}
            value={phase.progress ?? undefined}
            aria-label={t('Downloading…')}
          />
        </>
      )}

      {phase.name === 'ready' && (
        <>
          <p role="status" className="rf-updates-status rf-updates-ok">
            {t('Restart to finish')}
          </p>
          <button type="button" className="rf-btn rf-btn-primary rf-updates-action" onClick={() => void onRestart()}>
            {t('Restart')}
          </button>
        </>
      )}

      {phase.name === 'error' && (
        <>
          <p role="alert" className="rf-updates-status rf-updates-error">
            {phase.during === 'check'
              ? t('Could not check for updates.')
              : t('Update failed. Check your connection and try again.')}
          </p>
          {checkButton}
        </>
      )}
    </section>
  );
}
