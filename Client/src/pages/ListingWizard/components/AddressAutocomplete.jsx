import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MapPin } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api from '@/lib/api';

const isValidCoordinate = (latitude, longitude) =>
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

export default function AddressAutocomplete({
  value,
  onAddressChange,
  onSelect,
  disabled,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [manualEntry, setManualEntry] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);
  const cacheRef = useRef(new Map());

  useEffect(() => {
    const query = value.trim().replace(/\s+/g, ' ');
    if (!isOpen || manualEntry || disabled || query.length < 3) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const cacheKey = query.toLowerCase();
      const cachedSuggestions = cacheRef.current.get(cacheKey);
      if (cachedSuggestions) {
        setSuggestions(cachedSuggestions);
        setIsSearching(false);
        setSearchError('');
        return;
      }

      setIsSearching(true);
      setSearchError('');
      try {
        const { data } = await api.get('/geocoding/search', {
          params: { q: query },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        const results = Array.isArray(data?.results)
          ? data.results.flatMap((result) => {
              const latitude = Number(result.latitude);
              const longitude = Number(result.longitude);
              if (!isValidCoordinate(latitude, longitude)) return [];
              return [
                {
                  placeId: String(result.placeId),
                  address: result.address,
                  latitude,
                  longitude,
                },
              ];
            })
          : [];
        cacheRef.current.set(cacheKey, results);
        setSuggestions(results);
        setActiveIndex(-1);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSuggestions([]);
        setSearchError(
          error.response?.data?.message ||
            'Address suggestions are unavailable. You can enter the address manually.',
        );
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, isOpen, manualEntry, disabled]);

  const handleAddressInput = (event) => {
    onAddressChange(event.target.value);
    setSelectedPlaceId(null);
    setSuggestions([]);
    setSearchError('');
    setIsSearching(false);
    setActiveIndex(-1);
    setIsOpen(true);
  };

  const selectSuggestion = (suggestion) => {
    const latitude = Number(suggestion.latitude);
    const longitude = Number(suggestion.longitude);
    if (!isValidCoordinate(latitude, longitude)) return;
    setSelectedPlaceId(suggestion.placeId);
    setIsOpen(false);
    setActiveIndex(-1);
    onSelect({
      address: suggestion.address,
      latitude,
      longitude,
    });
  };

  const handleKeyDown = (event) => {
    if (!isOpen || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(
        (current) => (current <= 0 ? suggestions.length - 1 : current - 1),
      );
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const showNoResults =
    isOpen &&
    !isSearching &&
    value.trim().length >= 3 &&
    suggestions.length === 0;

  return (
    <div className="relative space-y-2">
      <Label
        htmlFor="listing-address"
        className="text-sm font-medium text-neutral-900"
      >
        Address
      </Label>
      {manualEntry ? (
        <div className="space-y-2">
          <Input
            id="listing-address"
            name="address"
            autoComplete="street-address"
            value={value}
            disabled={disabled}
            onChange={handleAddressInput}
            placeholder="Enter the property address"
            className="h-auto rounded-xl border-neutral-300 bg-white px-4 py-3 text-sm"
          />
          <button
            type="button"
            className="text-sm font-medium text-sky-700 underline underline-offset-4 disabled:opacity-50"
            onClick={() => {
              setManualEntry(false);
              setIsOpen(true);
            }}
            disabled={disabled}
          >
            Use address suggestions
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Input
              id="listing-address"
              name="address"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={isOpen && suggestions.length > 0}
              aria-controls="address-suggestions"
              autoComplete="off"
              value={value}
              disabled={disabled}
              onChange={handleAddressInput}
              onFocus={() => setIsOpen(true)}
              onKeyDown={handleKeyDown}
              placeholder="Search address, city, or neighborhood"
              className="h-auto rounded-xl border-neutral-300 bg-white px-4 py-3 pr-10 text-sm"
            />
            {isSearching && (
              <LoaderCircle
                className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-neutral-500"
                size={18}
                aria-hidden="true"
              />
            )}
          </div>

          {isOpen && suggestions.length > 0 && (
            <ul
              id="address-suggestions"
              role="listbox"
              className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1 shadow-lg [scrollbar-color:#d4d4d4_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-neutral-300"
            >
              {suggestions.map((suggestion, index) => {
                const selected =
                  suggestion.placeId === selectedPlaceId ||
                  suggestion.address === value;
                const active = index === activeIndex;
                return (
                  <li key={suggestion.placeId} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected || active}
                      className={`flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left text-sm ${
                        selected || active
                          ? 'bg-sky-50 text-neutral-950'
                          : 'text-neutral-700 hover:bg-neutral-50'
                      }`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectSuggestion(suggestion)}
                    >
                      <MapPin
                        size={16}
                        className="mt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{suggestion.address}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {showNoResults && (
            <div className="space-y-2 rounded-xl border border-neutral-200 bg-white px-3 py-3 text-sm shadow-sm">
              <p className="text-neutral-600">
                {searchError || 'No results. Enter manually'}
              </p>
              <button
                type="button"
                className="font-medium text-sky-700 underline underline-offset-4"
                onClick={() => {
                  setManualEntry(true);
                  setIsOpen(false);
                  setSuggestions([]);
                }}
              >
                No results. Enter manually
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
