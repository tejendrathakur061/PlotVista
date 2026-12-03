import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROPERTY_TYPE_CONFIG } from '@/config/propertyTypes';

const formatPropertyType = (value) =>
  value
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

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
    <form className="space-y-7" onSubmit={onContinue}>
      <div className="space-y-2">
        <Label htmlFor="listing-title">Listing title</Label>
        <Input
          id="listing-title"
          name="title"
          autoComplete="off"
          maxLength={120}
          required
          value={formState.title}
          disabled={disabled}
          aria-invalid={Boolean(error && !formState.title.trim())}
          aria-describedby={error && !formState.title.trim() ? 'title-error' : undefined}
          onChange={(event) => onChange('title', event.target.value)}
          placeholder="A short, memorable title"
        />
        {error && !formState.title.trim() && (
          <p id="title-error" className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="listing-description">Description</Label>
        <textarea
          id="listing-description"
          name="description"
          rows={5}
          maxLength={5000}
          value={formState.description}
          disabled={disabled}
          onChange={(event) => onChange('description', event.target.value)}
          placeholder="Share what makes this property special."
          className="w-full resize-y rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-neutral-700 focus:ring-2 focus:ring-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-100"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="property-type">Property type</Label>
        <select
          id="property-type"
          name="propertyType"
          value={formState.propertyType}
          disabled={disabled}
          onChange={(event) => onChange('propertyType', event.target.value)}
          className="w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-neutral-700 focus:ring-2 focus:ring-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-100"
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
          {[
            { value: 'sale', label: 'For sale' },
            { value: 'rent', label: 'For rent' },
          ].map((mode) => (
            <label
              key={mode.value}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                formState.listingMode === mode.value
                  ? 'border-neutral-900 bg-neutral-50'
                  : 'border-neutral-300 bg-white'
              } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
            >
              <input
                type="radio"
                name="listingMode"
                value={mode.value}
                checked={formState.listingMode === mode.value}
                onChange={(event) => onChange('listingMode', event.target.value)}
                className="accent-neutral-900"
              />
              {mode.label}
            </label>
          ))}
        </div>
      </fieldset>

      {error && formState.title.trim() && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-end border-t border-neutral-200 pt-5">
        <Button type="submit" size="lg" disabled={disabled || saving}>
          {saving ? 'Saving…' : 'Continue'}
          {!saving && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
    </form>
  );
}
