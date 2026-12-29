import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AMENITIES } from '@/config/amenities';
import NumericInput from '../components/NumericInput';

const FURNISHING_OPTIONS = [
  { value: 'furnished', label: 'Furnished' },
  { value: 'semi-furnished', label: 'Semi-furnished' },
  { value: 'unfurnished', label: 'Unfurnished' },
];

const formatAmenity = (amenity) =>
  amenity
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export default function Step4Attributes({
  formState,
  onChange,
  onBack,
  onNext,
  disabled,
  saving,
  error,
}) {
  const amenities = formState.amenities || [];

  const toggleAmenity = (amenity) => {
    const nextAmenities = amenities.includes(amenity)
      ? amenities.filter((selected) => selected !== amenity)
      : [...amenities, amenity];
    onChange('amenities', nextAmenities);
  };

  return (
    <form
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Attributes &amp; amenities
        </h2>
        <p className="text-sm text-neutral-600">
          Add the core property details and available amenities.
        </p>
      </header>

      <div className="grid gap-5 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-5 sm:grid-cols-3 sm:p-6">
        <NumericInput
          id="bedrooms"
          label="Bedrooms"
          value={formState.bedrooms}
          step="1"
          disabled={disabled}
          onChange={(value) => onChange('bedrooms', value)}
        />
        <NumericInput
          id="bathrooms"
          label="Bathrooms"
          value={formState.bathrooms}
          step="1"
          disabled={disabled}
          onChange={(value) => onChange('bathrooms', value)}
        />
        <NumericInput
          id="property-area"
          label="Area (sqft)"
          value={formState.area}
          disabled={disabled}
          onChange={(value) => onChange('area', value)}
        />
      </div>

      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-medium text-neutral-900">
          Furnishing
        </legend>
        <div className="flex flex-wrap gap-2">
          {FURNISHING_OPTIONS.map((option) => {
            const checked = formState.furnishing === option.value;
            return (
              <label
                key={option.value}
                className={`inline-flex cursor-pointer items-center rounded-full border px-4 py-2 text-sm transition-colors ${
                  checked
                    ? 'border-sky-600 bg-sky-50 font-medium text-sky-900'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input
                  type="radio"
                  name="furnishing"
                  value={option.value}
                  checked={checked}
                  onChange={(event) =>
                    onChange('furnishing', event.target.value)
                  }
                  className="sr-only"
                />
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-medium text-neutral-900">
          Amenities
        </legend>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {AMENITIES.map((amenity) => {
            const checked = amenities.includes(amenity);
            return (
              <label
                key={amenity}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 text-sm transition-colors ${
                  checked
                    ? 'border-sky-600 bg-sky-50 text-sky-900'
                    : 'border-neutral-200 bg-white text-neutral-800 hover:border-neutral-300'
                } ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
              >
                <input
                  type="checkbox"
                  name="amenities"
                  value={amenity}
                  checked={checked}
                  onChange={() => toggleAmenity(amenity)}
                  className="peer sr-only"
                />
                <span
                  className={`grid size-5 shrink-0 place-items-center rounded-md border transition-colors ${
                    checked
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-neutral-300 bg-white text-transparent'
                  }`}
                  aria-hidden="true"
                >
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="font-medium">{formatAmenity(amenity)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-between border-t border-neutral-100 pt-6">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={disabled || saving}
          className="h-11 rounded-full border-neutral-300 px-5 text-neutral-700"
        >
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <Button
          type="submit"
          disabled={disabled || saving}
          className="h-11 rounded-full bg-sky-600 px-6 text-sm font-medium text-white hover:bg-sky-700"
        >
          {saving ? 'Saving…' : 'Next'}
          {!saving && <ArrowRight aria-hidden="true" />}
        </Button>
      </div>
    </form>
  );
}
