import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import AddressAutocomplete from '../components/AddressAutocomplete';
import { lazy, Suspense } from 'react';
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
    <form className="space-y-7" onSubmit={handleSubmit}>
      <header className="space-y-2">
        <h2 className="font-heading text-2xl text-neutral-950">Location</h2>
        <p className="text-sm text-neutral-600">
          Search for the property address, then confirm its location on the map.
        </p>
      </header>

      <AddressAutocomplete
        value={formState.address}
        onAddressChange={handleAddressChange}
        onSelect={handleSuggestionSelect}
        disabled={disabled}
      />

      <Suspense fallback={null}>
        <MapPinPicker
        latitude={formState.latitude}
        longitude={formState.longitude}
        onLocationChange={handleMapLocationChange}
        disabled={disabled}
      />
      </Suspense>

      <p className="text-xs text-neutral-600" aria-live="polite">
        {hasValidCoordinates(formState.latitude, formState.longitude)
          ? `Selected coordinates: ${formState.latitude}, ${formState.longitude}`
          : 'Select a suggestion or click the map to set the pin.'}
      </p>

      <div className="space-y-2">
        <Label htmlFor="neighborhood-notes">Neighborhood Notes</Label>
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
          className="w-full resize-y rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-500 focus:border-neutral-700 focus:ring-2 focus:ring-neutral-200 disabled:cursor-not-allowed disabled:bg-neutral-100"
        />
      </div>

      {(validationError || error) && (
        <p className="text-sm text-red-700" role="alert">
          {validationError || error}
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
