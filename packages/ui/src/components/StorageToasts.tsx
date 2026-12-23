// StorageToasts.tsx — warnings about data files: saving failed, a file is locked, or an unusable
// file was kept under another name.
import { colon } from '../i18n/i18n';
import type { Translator } from '../i18n/i18n';
import { StoreLockedError, StoreSetAsideError } from '../storage/errors';
import { Icon } from './ui/Icon';

export function storageErrorText(error: unknown, t: Translator): string {
  if (error instanceof StoreSetAsideError) {
    const message = t('A data file could not be read, so a new one was started. The old file was kept as');
    return `${message}${colon(t)}${error.keptAs}`;
  }
  if (error instanceof StoreLockedError) {
    return t('A data file could not be opened. Changes to it are not saved until you restart Rafale.');
  }
  return t('Could not save your data. Check that the app can write to its folder.');
}

export interface StorageToastsProps {
  errors: readonly unknown[];
  /** Receives every error behind the dismissed message. */
  onDismiss: (errors: readonly unknown[]) => void;
  t: Translator;
}

export function StorageToasts({ errors, onDismiss, t }: StorageToastsProps) {
  const byText = new Map<string, unknown[]>();
  for (const error of errors) {
    const text = storageErrorText(error, t);
    byText.set(text, [...(byText.get(text) ?? []), error]);
  }
  return [...byText].map(([text, group]) => (
    <p key={text} className="rf-toast" role="alert">
      <span>{text}</span>
      <button type="button" className="rf-toast-dismiss" onClick={() => onDismiss(group)} aria-label={t('Close')}>
        <Icon name="close" size={14} />
      </button>
    </p>
  ));
}
