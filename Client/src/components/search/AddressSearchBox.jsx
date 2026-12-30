import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MapPin, Search as SearchIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';

/**
 * Stage 8 address autocomplete for the search page.
 *
 * Talks only to our own /api/geo/autocomplete proxy, never to the geocoding
 * provider, so no provider credentials can reach the browser. It is separate
 * from the Stage 7 text search: picking a place moves the map, it does not set
 * the `q` filter.
 */
const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 300;

export default function AddressSearchBox({
  onSelect,
  placeholder,
  initialValue = '',
  onTextChange,
  bare = false,
  ariaLabel = 'Search a place to centre the map',
  className = '',
}) {
  const [value, setValue] = useState(initialValue);
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | loading | ready | empty | error
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const requestIdRef = useRef(0);
  // Choosing a suggestion sets the input text; do not search it again.
  const chosenRef = useRef('');
  // A value restored from the URL on mount must not open the suggestion list.
  const skipInitialRef = useRef(true);

  useEffect(() => {
    if (skipInitialRef.current) {
      skipInitialRef.current = false;
      return undefined;
    }
    const query = value.trim().replace(/\s+/g, ' ');
    if (chosenRef.current && chosenRef.current === value) {
      chosenRef.current = '';
      return undefined;
    }
    const tooShort = query.length < MIN_QUERY_LENGTH;
    const controller = new AbortController();

    // The reset runs in the timer too, so no state is set during render/effect
    // synchronously.
    const timer = window.setTimeout(async () => {
      if (tooShort) {
        setStatus('idle');
        setResults([]);
        setError('');
        return;
      }

      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setStatus('loading');
      setError('');

      try {
        const { data } = await api.get('/geo/autocomplete', {
          params: { q: query },
          signal: controller.signal,
        });
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;

        const next = Array.isArray(data?.results)
          ? data.results.filter(
              (result) =>
                Number.isFinite(Number(result.latitude)) &&
                Number.isFinite(Number(result.longitude)),
            )
          : [];
        setResults(next);
        setActiveIndex(-1);
        setStatus(next.length > 0 ? 'ready' : 'empty');
        setOpen(true);
      } catch (requestError) {
        if (controller.signal.aborted) return;
        if (controller.signal.aborted || requestId !== requestIdRef.current) return;
        setResults([]);
        setStatus('error');
        setError(
          requestError.response?.data?.message ||
            'Address search is unavailable. Pick a point on the map instead.',
        );
        setOpen(true);
      }
    }, tooShort ? 0 : DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  const choose = (result) => {
    chosenRef.current = result.address;
    setValue(result.address);
    onTextChange?.(result.address);
    setOpen(false);
    setResults([]);
    setStatus('idle');
    setActiveIndex(-1);
    onSelect?.({
      address: result.address,
      latitude: Number(result.latitude),
      longitude: Number(result.longitude),
    });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'Enter') {
      // Enter on a highlighted suggestion picks it; any other Enter submits the
      // search and closes the list so it does not stay on screen.
      if (open && results.length > 0 && activeIndex >= 0) {
        event.preventDefault();
        choose(results[activeIndex]);
      } else {
        setOpen(false);
        setResults([]);
        setActiveIndex(-1);
      }
      return;
    }
    if (!open || results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % results.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex(
        (current) => (current <= 0 ? results.length - 1 : current - 1),
      );
    }
  };

  const showPanel = open && value.trim().length >= MIN_QUERY_LENGTH;

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <SearchIcon
          size={bare ? 18 : 16}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500"
          aria-hidden="true"
        />
        <Input
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showPanel && results.length > 0}
          aria-controls="address-search-suggestions"
          autoComplete="off"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            onTextChange?.(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder || 'Search a city, area, or address'}
          aria-label={ariaLabel}
          className={
            bare
              ? 'h-11 border-0 bg-transparent pl-10 pr-9 shadow-none focus-visible:ring-0'
              : 'h-10 rounded-xl pl-9 pr-9'
          }
        />
        {status === 'loading' && (
          <LoaderCircle
            size={16}
            className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-neutral-500"
            aria-hidden="true"
          />
        )}
      </div>

      {showPanel && status === 'empty' && (
        <p
          role="status"
          className="absolute z-30 mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-600 shadow-lg"
        >
          No results for “{value.trim()}”. Pick a point on the map instead.
        </p>
      )}

      {showPanel && status === 'error' && (
        <p
          role="alert"
          className="absolute z-30 mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-600 shadow-lg"
        >
          {error}
        </p>
      )}

      {showPanel && results.length > 0 && (
        <ul
          id="address-search-suggestions"
          role="listbox"
          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
        >
          {results.map((result, index) => (
            <li key={result.placeId || result.address} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(result)}
                className={`flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                  index === activeIndex
                    ? 'bg-neutral-100 text-neutral-950'
                    : 'text-neutral-700 hover:bg-neutral-50'
                }`}
              >
                <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{result.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
