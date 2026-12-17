// Kbd.tsx — keyboard key badge (shortcut hints).
import type { HTMLAttributes, ReactNode } from 'react';

export interface KbdProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
}

export function Kbd({ className, children, ...rest }: KbdProps) {
  const cls = ['rf-kbd', className ?? ''].filter((c) => c.length > 0).join(' ');
  return (
    <kbd className={cls} {...rest}>
      {children}
    </kbd>
  );
}
