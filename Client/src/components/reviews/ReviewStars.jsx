import { Star } from 'lucide-react';

export default function ReviewStars({ value = 0, onChange, size = 16 }) {
  const interactive = typeof onChange === 'function';
  return (
    <div className="inline-flex items-center gap-0.5" role={interactive ? 'radiogroup' : undefined}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        if (interactive) {
          return (
            <button
              key={star}
              type="button"
              onClick={() => onChange(star)}
              aria-label={`${star} star${star > 1 ? 's' : ''}`}
              className="p-0.5 text-neutral-300 transition-colors hover:text-neutral-900"
            >
              <Star
                size={size}
                fill={filled ? 'currentColor' : 'none'}
                className={filled ? 'text-neutral-900' : 'text-neutral-300'}
              />
            </button>
          );
        }
        return (
          <Star
            key={star}
            size={size}
            fill={filled ? 'currentColor' : 'none'}
            className={filled ? 'text-neutral-900' : 'text-neutral-300'}
            aria-hidden="true"
          />
        );
      })}
    </div>
  );
}