// StarRating.tsx — row of three stars; earned stars are filled and pop in one after another.
import { Icon } from './Icon';

export interface StarRatingProps {
  stars: number;
  /** Accessible label, e.g. "2/3". */
  label: string;
  size?: number;
  className?: string;
}

export function StarRating({ stars, label, size = 30, className }: StarRatingProps) {
  return (
    <div className={`rf-stars${className ? ` ${className}` : ''}`} role="img" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className={`rf-star${i < stars ? ' is-on' : ''}`}
          style={{ width: size, height: size }}
        >
          <Icon name="star" size={size} />
        </span>
      ))}
    </div>
  );
}
