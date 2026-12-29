import { useState, lazy, Suspense } from 'react';
import { ArrowLeft, ArrowRight, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import AddressAutocomplete from '../components/AddressAutocomplete';
const MapPinPicker = lazy(() => import('../components/MapPinPicker'));

const hasValidCoordinates = (latitude, longitude) =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

export default function Step6Location({
  formState,
  onChange,
  onBack,
  onNext,
  disabled,
  saving,
  error,
}) {
  const [validationError, setValidationError] = useState('');

  const handleAddressChange = (address) => {
    onChange('address', address);
    onChange('latitude', null);
    onChange('longitude', null);
    setValidationError('');
  };

  const handleSuggestionSelect = ({ address, latitude, longitude }) => {
    onChange('address', address);
    onChange('latitude', Number(latitude));
    onChange('longitude', Number(longitude));
    setValidationError('');
  };

  const handleMapLocationChange = ({ latitude, longitude }) => {
    onChange('latitude', Number(latitude));
    onChange('longitude', Number(longitude));
    setValidationError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!formState.address.trim()) {
      setValidationError('Enter an address to continue.');
      return;
    }
    if (!hasValidCoordinates(formState.latitude, formState.longitude)) {
      setValidationError('Select a valid location on the map to continue.');
      return;
    }
    setValidationError('');
    onNext(event);
  };

  return (
    <form className="space-y-8" onSubmit={handleSubmit}>
      <header className="space-y-1.5">
        <h2 className="font-serif text-2xl font-semibold text-neutral-900">
          Location
        </h2>
        <p className="text-sm text-neutral-600">
          Search for the property address, then confirm its location on the map.
        </p>
      </header>

      <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 p-5 sm:p-6">
        <AddressAutocomplete
          value={formState.address}
          onAddressChange={handleAddressChange}
          onSelect={handleSuggestionSelect}
          disabled={disabled}
        />

        <div className="mt-5">
          <Suspense fallback={null}>
            <MapPinPicker
              latitude={formState.latitude}
              longitude={formState.longitude}
              onLocationChange={handleMapLocationChange}
              disabled={disabled}
            />
          </Suspense>
        </div>

        <p
          className={`mt-3 flex items-start gap-1.5 text-xs ${
            hasValidCoordinates(formState.latitude, formState.longitude)
              ? 'text-emerald-700'
              : 'text-neutral-500'
          }`}
          aria-live="polite"
        >
          <MapPin size={13} aria-hidden="true" className="mt-0.5 shrink-0" />
          {hasValidCoordinates(formState.latitude, formState.longitude)
            ? `Selected coordinates: ${formState.latitude}, ${formState.longitude}`
            : 'Select a suggestion or click the map to set the pin.'}
        </p>
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="neighborhood-notes"
          className="text-sm font-medium text-neutral-900"
        >
          Neighborhood notes
        </Label>
        <textarea
          id="neighborhood-notes"
          name="neighborhoodNotes"
          rows={4}
          maxLength={2000}
          value={formState.neighborhoodNotes}
          disabled={disabled}
          onChange={(event) => {
            onChange('neighborhoodNotes', event.target.value);
            setValidationError('');
          }}
          placeholder="Nearby landmarks, neighborhood details, or directions."
          className="w-full resize-y rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
        />
      </div>

      {(validationError || error) && (
        <p className="text-sm text-red-700" role="alert">
          {validationError || error}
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
