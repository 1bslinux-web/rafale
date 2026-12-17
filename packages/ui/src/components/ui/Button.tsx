// Button.tsx — shared button: default / primary / ghost / icon with an optional Kbd hint.
// The Kbd hint is aria-hidden: the accessible name comes from the visible label only.
import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Kbd } from './Kbd';

export type ButtonVariant = 'default' | 'primary' | 'ghost' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** Shortcut badge shown on the right (e.g. "Enter", "R"). */
  kbd?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', kbd, className, children, type = 'button', ...rest },
  ref,
) {
  const variantClass =
    variant === 'primary' ? 'rf-btn-primary' : variant === 'ghost' ? 'rf-btn-ghost' : variant === 'icon' ? 'rf-btn-icon' : '';
  const cls = ['rf-btn', variantClass, className ?? ''].filter((c) => c.length > 0).join(' ');
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      <span className="rf-btn-text">{children}</span>
      {kbd !== undefined && kbd !== null && (
        <Kbd className="rf-btn-kbd" aria-hidden="true">
          {kbd}
        </Kbd>
      )}
    </button>
  );
});
