import { Check } from 'lucide-react';

const STEPS = [
  { n: 1, label: 'Basics' },
  { n: 2, label: 'Details' },
  { n: 3, label: 'Pricing' },
  { n: 4, label: 'Features' },
  { n: 5, label: 'Media' },
  { n: 6, label: 'Location' },
  { n: 7, label: 'Review' },
];

export default function WizardProgress({ currentStep }) {
  const step = Math.min(7, Math.max(1, Number(currentStep) || 1));
  const percent = Math.round((step / 7) * 100);

  return (
    <div className="space-y-4" aria-label={`Step ${step} of 7`}>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-neutral-900">Step {step} of 7</span>
        <span className="text-neutral-500">{percent}% complete</span>
      </div>

      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((item, index) => {
          const done = item.n < step;
          const current = item.n === step;
          return (
            <li
              key={item.n}
              className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2"
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold transition-colors ${
                  current
                    ? 'bg-sky-600 text-white ring-4 ring-sky-100'
                    : done
                      ? 'border border-sky-200 bg-sky-50 text-sky-700'
                      : 'border border-neutral-200 bg-white text-neutral-400'
                }`}
              >
                {done ? <Check size={13} aria-hidden="true" /> : item.n}
              </span>
              <span
                className={`hidden truncate text-xs xl:block ${
                  current
                    ? 'font-medium text-neutral-900'
                    : done
                      ? 'text-neutral-600'
                      : 'text-neutral-400'
                }`}
              >
                {item.label}
              </span>
              {index < STEPS.length - 1 && (
                <span
                  className={`h-px flex-1 rounded-full ${
                    done ? 'bg-sky-300' : 'bg-neutral-200'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>

      <div
        className="h-1.5 overflow-hidden rounded-full bg-neutral-100"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={7}
        aria-valuenow={step}
        aria-label={`Step ${step} of 7`}
      >
        <div
          className="h-full rounded-full bg-sky-600 transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
