// CapsLockBadge.tsx — subtle live warning badge when Caps Lock is active.
import type { Translator } from '../i18n/i18n';

export interface CapsLockBadgeProps {
  active: boolean;
  t: Translator;
}

export function CapsLockBadge({ active, t }: CapsLockBadgeProps) {
  if (!active) return null;
  return (
    <span className="rf-capslock" role="status" aria-live="polite">
      {t('Caps Lock')}
    </span>
  );
}
