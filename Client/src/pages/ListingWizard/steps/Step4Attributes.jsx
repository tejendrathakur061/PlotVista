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
      className="space-y-7"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
      }}
    >
      <header className="space-y-2">
        <h2 className="font-heading text-2xl text-neutral-950">
          Attributes &amp; amenities
        </h2>
        <p className="text-sm text-neutral-600">
          Add the core property details and available amenities.
        </p>
      </header>

      <div className="grid gap-5 sm:grid-cols-2">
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
        <div className="flex flex-wrap gap-4">
          {FURNISHING_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex items-center gap-2 text-sm text-neutral-800"
            >
              <input
                type="radio"
                name="furnishing"
                value={option.value}
                checked={formState.furnishing === option.value}
                onChange={(event) => onChange('furnishing', event.target.value)}
                className="accent-neutral-900"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-3" disabled={disabled}>
        <legend className="text-sm font-medium text-neutral-900">
          Amenities
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {AMENITIES.map((amenity) => (
            <label
              key={amenity}
              className="flex items-center gap-3 rounded-xl border border-neutral-300 px-4 py-3 text-sm text-neutral-800"
            >
              <input
                type="checkbox"
                name="amenities"
                value={amenity}
                checked={amenities.includes(amenity)}
                onChange={() => toggleAmenity(amenity)}
                className="size-4 accent-neutral-900"
              />
              {formatAmenity(amenity)}
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      <div className="flex justify-between border-t border-neutral-200 pt-5">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          disabled={disabled || saving}
        >
          Back
        </Button>
        <Button type="submit" size="lg" disabled={disabled || saving}>
          {saving ? 'Saving…' : 'Next'}
        </Button>
      </div>
    </form>
  );
}
