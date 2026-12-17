// Segmented.tsx — segmented choice group (mode choice on the first-run card).
import type { ReactNode } from 'react';

export interface SegmentedOption<T extends string = string> {
  id: T;
  label: ReactNode;
}

export interface SegmentedProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegmentedProps<T>) {
  const cls = ['rf-segmented', className ?? ''].filter((c) => c.length > 0).join(' ');
  return (
    <div className={cls} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={`rf-segmented-item${value === o.id ? ' is-active' : ''}`}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
