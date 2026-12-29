import { ArrowRight, KeyRound, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROPERTY_TYPE_CONFIG } from '@/config/propertyTypes';

const formatPropertyType = (value) =>
  value
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const MODE_OPTIONS = [
  {
    value: 'sale',
    label: 'For sale',
    hint: 'Set a sale price for the property.',
    icon: Tag,
  },
  {
    value: 'rent',
    label: 'For rent',
    hint: 'Add rent, period, and deposit.',
    icon: KeyRound,
  },
];

export default function Step1Basics({
  formState,
  onChange,
  onContinue,
  disabled,
  saving,
  error,
}) {
  const propertyTypes = Object.keys(PROPERTY_TYPE_CONFIG);

  return (
    <form className="space-y-8" onSubmit={onContinue}>
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Basics
        </h2>
        <p className="text-sm text-neutral-600">
          Give buyers a clear first impression of your property.
        </p>
      </header>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label
            htmlFor="listing-title"
            className="text-sm font-medium text-neutral-900"
          >
            Listing title
          </Label>
          <span className="text-xs text-neutral-400">
            {formState.title.length}/120
          </span>
        </div>
        <Input
          id="listing-title"
          name="title"
          autoComplete="off"
          maxLength={120}
          required
          value={formState.title}
          disabled={disabled}
          aria-invalid={Boolean(error && !formState.title.trim())}
          aria-describedby={
            error && !formState.title.trim() ? 'title-error' : undefined
          }
          onChange={(event) => onChange('title', event.target.value)}
          placeholder="A short, memorable title"
          className="h-auto rounded-xl border-neutral-300 bg-white px-4 py-3 text-sm"
        />
        {error && !formState.title.trim() && (
          <p id="title-error" className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="listing-description"
          className="text-sm font-medium text-neutral-900"
        >
          Description
        </Label>
        <textarea
          id="listing-description"
          name="description"
          rows={5}
          maxLength={5000}
          value={formState.description}
          disabled={disabled}
          onChange={(event) => onChange('description', event.target.value)}
          placeholder="Share what makes this property special."
          className="w-full resize-y rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
        />
        <p className="text-xs text-neutral-500">
          Mention the layout, light, nearby landmarks, and recent upgrades.
        </p>
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="property-type"
          className="text-sm font-medium text-neutral-900"
        >
          Property type
        </Label>
        <select
          id="property-type"
          name="propertyType"
          value={formState.propertyType}
          disabled={disabled}
          onChange={(event) => onChange('propertyType', event.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
        >
          {propertyTypes.map((propertyType) => (
            <option key={propertyType} value={propertyType}>
              {formatPropertyType(propertyType)}
            </option>
          ))}
        </select>
      </div>

      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-medium text-neutral-900">
          Listing mode
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {MODE_OPTIONS.map((mode) => {
            const Icon = mode.icon;
            const checked = formState.listingMode === mode.value;
            return (
              <label
                key={mode.value}
                className={`relative flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-4 text-sm transition-colors ${
                  checked
                    ? 'border-sky-600 bg-sky-50'
                    : 'border-neutral-200 bg-white hover:border-neutral-300'
                } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input
                  type="radio"
                  name="listingMode"
                  value={mode.value}
                  checked={checked}
                  onChange={(event) =>
                    onChange('listingMode', event.target.value)
                  }
                  className="sr-only"
                />
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                    checked
                      ? 'bg-sky-600 text-white'
                      : 'bg-neutral-100 text-neutral-500'
                  }`}
                >
                  <Icon size={17} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium text-neutral-900">
                    {mode.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-neutral-500">
                    {mode.hint}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error && formState.title.trim() && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-end border-t border-neutral-100 pt-6">
        <Button
          type="submit"
          disabled={disabled || saving}
          className="h-11 rounded-full bg-sky-600 px-6 text-sm font-medium text-white hover:bg-sky-700"
        >
          {saving ? 'Saving…' : 'Continue'}
          {!saving && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
    </form>
  );
}
