export default function WizardProgress({ currentStep }) {
  const step = Math.min(7, Math.max(1, Number(currentStep) || 1));

  return (
    <div className="space-y-3" aria-label={`Step ${step} of 7`}>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-neutral-900">Step {step} of 7</span>
        <span className="text-neutral-500">
          {Math.round((step / 7) * 100)}% complete
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-neutral-200"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={7}
        aria-valuenow={step}
        aria-label={`Step ${step} of 7`}
      >
        <div
          className="h-full rounded-full bg-neutral-900 transition-[width]"
          style={{ width: `${(step / 7) * 100}%` }}
        />
      </div>
    </div>
  );
}
