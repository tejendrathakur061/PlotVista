import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search as SearchIcon,
  SlidersHorizontal,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ListingResultCard from '@/components/search/ListingResultCard';
import SearchFilters from '@/components/search/SearchFilters';
import MapErrorBoundary from '@/components/search/MapErrorBoundary';
import AddressSearchBox from '@/components/search/AddressSearchBox';

// Lazy so a failure to load the map code is caught by the boundary below.
const SearchMap = lazy(() => import('@/components/search/SearchMap'));
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import {
  PAGE_SIZE,
  RADIUS_KM_OPTIONS,
  SORT_OPTIONS,
  boundsEqual,
  countActiveFilters,
  mapViewKey,
  defaultSortFor,
  describeActiveFilters,
  parseSearchParams,
  roundCoordinate,
  serializeSearchState,
} from '@/lib/searchParams';

const EMPTY_STATE = {
  q: '',
  mode: '',
  propertyTypes: [],
  furnishing: [],
  amenities: [],
  priceMin: null,
  priceMax: null,
  bedroomsMin: null,
  bathroomsMin: null,
  areaMin: null,
  areaMax: null,
  areaUnit: '',
  days: '',
  verifiedOnly: false,
  sort: 'newest',
  page: 1,
  bounds: null,
  radius: null,
  mapView: null,
};

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const canonical = searchParams.toString();

  // The URL is the single source of truth: the state is always parsed from it.
  const state = useMemo(
    () => parseSearchParams(new URLSearchParams(canonical)),
    [canonical],
  );

  const [filtersOpen, setFiltersOpen] = useState(false);
  // The card the user clicked; the map centres on it without a new search.
  const [focus, setFocus] = useState(null);
  // Radius search: the center comes from a map click or the address field.
  const [picking, setPicking] = useState(false);
  const [request, setRequest] = useState({
    key: '',
    response: null,
    error: '',
  });
  const [refreshToken, setRefreshToken] = useState(0);
  const queryRef = useRef(null);

  // Compare the in-flight key to the current one instead of setting a loading
  // flag inside the effect, which would cause a cascading render.
  const requestKey = `${canonical}#${refreshToken}`;
  const loading = request.key !== requestKey;
  const error = loading ? '' : request.error;
  const data = loading || error ? null : request.response;

  // Keep the URL canonical (stable order, no empty/default params).
  useEffect(() => {
    const normalized = serializeSearchState(state);
    if (normalized !== canonical) {
      setSearchParams(normalized, { replace: true });
    }
  }, [canonical, state, setSearchParams]);

  const applyState = (next) =>
    setSearchParams(serializeSearchState(next), { replace: true });

  // Filter changes reset to page 1; sorting is a filter change too.
  const updateFilters = (patch) =>
    applyState({ ...state, ...patch, page: 1 });

  /**
   * Map -> list. The map is the primary control: its settled viewport is a
   * filter, written to the URL next to the Stage 7 filters. Page 1 is restored
   * because the old page number belongs to the old area.
   */
  /**
   * Map -> URL. The camera (map_lat/map_lng/map_zoom) is always written so a
   * shared link reopens the same view; the search box (ne/sw) is only written
   * when the map is the area filter. Stage 7 params are merged, never replaced.
   */
  const handleViewportChange = ({ bounds, view }) => {
    if (!view) return;
    const sameView = mapViewKey(view) === mapViewKey(state.mapView);

    if (state.radius) {
      if (sameView) return;
      applyState({ ...state, mapView: view });
      return;
    }

    if (boundsEqual(bounds, state.bounds) && sameView) return;
    applyState({ ...state, bounds, mapView: view, page: 1 });
  };

  const applyRadius = (latitude, longitude, radiusKm) => {
    applyState({
      ...state,
      bounds: null,
      radius: {
        latitude: roundCoordinate(latitude),
        longitude: roundCoordinate(longitude),
        radiusKm: radiusKm ?? state.radius?.radiusKm ?? 5,
      },
      page: 1,
    });
  };

  const clearRadius = () => applyState({ ...state, radius: null, page: 1 });

  /**
   * Address autocomplete: move the map, nothing else. The Stage 7 text filter
   * (`q`) stays as it is; if a radius search is active, this also becomes its
   * center, which is the only case where the results change.
   */
  const handleAddressSelect = ({ latitude, longitude }) => {
    focusCamera({
      id: `place:${latitude},${longitude}`,
      latitude,
      longitude,
      zoom: 14,
    });
    if (state.radius) applyRadius(latitude, longitude);
  };

  /**
   * List -> map. Moves the camera and remembers it in the URL, so Back from a
   * listing returns to the same view. Filters, sort and page are kept.
   */
  const focusCamera = ({ id, latitude, longitude, zoom = 15 }) => {
    setFocus({ id, latitude, longitude, zoom });
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
    applyState({
      ...state,
      mapView: {
        latitude: Number(latitude.toFixed(4)),
        longitude: Number(longitude.toFixed(4)),
        zoom,
      },
    });
  };

  const activeFilterCount = countActiveFilters(state);
  // Reset clears the facets but keeps whatever is typed in the search box.
  const clearFilters = () =>
    applyState({
      ...EMPTY_STATE,
      q: state.q,
      sort: defaultSortFor(state.q),
    });

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    api
      .get(`/listings/search?${canonical}`, { signal: controller.signal })
      .then(({ data: response }) => {
        if (!active) return;
        setRequest({ key: requestKey, response, error: '' });
        if (response.page !== state.page) {
          // The server clamped an out-of-range page; keep the URL shareable.
          setSearchParams(
            serializeSearchState({ ...state, page: response.page }),
            { replace: true },
          );
        }
      })
      .catch((requestError) => {
        if (!active || requestError.code === 'ERR_CANCELED') return;
        setRequest({
          key: requestKey,
          response: null,
          error:
            requestError.response?.data?.message ||
            requestError.message ||
            'Unable to search listings.',
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [canonical, requestKey, state, setSearchParams]);

  const results = data?.results ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const sortOptions = SORT_OPTIONS.filter(
    (option) => option.value !== 'relevance' || state.q,
  );
  const activeFilters = describeActiveFilters(state);
  const firstResult = total === 0 ? 0 : (state.page - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(state.page * PAGE_SIZE, total);

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <main className="mx-auto max-w-7xl px-6 pb-20 pt-28 lg:px-10">
        <header className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-400">
            Explore
          </p>
          <h1 className="mt-2 font-serif text-4xl font-semibold text-neutral-900 sm:text-5xl">
            Find a place that feels like yours.
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Search every live listing, narrow it down with filters, and share the
            exact search by copying the address bar.
          </p>
        </header>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            updateFilters({ q: (queryRef.current?.value || '').trim() });
          }}
          className="mt-8 flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm sm:flex-row"
        >
          <div className="flex flex-1 items-center gap-3 px-3">
            <SearchIcon size={18} className="text-neutral-400" aria-hidden="true" />
            <Input
              // Remount when the URL query changes (back/forward, shared link).
              key={state.q}
              ref={queryRef}
              defaultValue={state.q}
              placeholder="Title, description, address, or neighborhood notes"
              aria-label="Search listings"
              className="h-11 border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFiltersOpen((open) => !open)}
              className="h-11 gap-2 rounded-xl border-neutral-300 px-4 lg:hidden"
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              Filters
            </Button>
            <Button
              type="submit"
              className="h-11 gap-2 rounded-xl bg-neutral-900 px-6 hover:bg-neutral-800"
            >
              <SearchIcon size={16} aria-hidden="true" />
              Search
            </Button>
          </div>
        </form>

        <div className="mt-10 grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[17rem_minmax(0,1fr)_24rem]">
          <aside
            className={`${filtersOpen ? 'block' : 'hidden'} order-1 lg:order-none lg:block`}
            aria-label="Search filters"
          >
            {/* Sticky panel: the filter rail stays in view while results scroll. */}
            <div className="lg:sticky lg:top-24">
              <div className="flex max-h-[calc(100dvh-7rem)] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal
                      size={15}
                      className="text-neutral-400"
                      aria-hidden="true"
                    />
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Filters
                    </h2>
                    {activeFilterCount > 0 && (
                      <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-medium leading-none text-white">
                        {activeFilterCount}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={clearFilters}
                    disabled={activeFilterCount === 0}
                    className="text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Reset
                  </button>
                </div>
                <div className="overflow-y-auto px-5 py-5 [scrollbar-color:#d4d4d4_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-neutral-200 [&::-webkit-scrollbar-track]:bg-transparent">
                  <SearchFilters state={state} onChange={updateFilters} />
                </div>
              </div>
            </div>
          </aside>

          <section aria-labelledby="results-heading" className="order-3 lg:order-none">
            <div className="flex flex-col gap-4 border-b border-neutral-200 pb-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id="results-heading"
                  className="font-serif text-2xl font-semibold text-neutral-900"
                >
                  {loading
                    ? 'Searching listings…'
                    : `${total} ${total === 1 ? 'listing' : 'listings'}`}
                </h2>
                {!loading && total > 0 && (
                  <p className="mt-1 text-sm text-neutral-500">
                    Showing {firstResult}–{lastResult} of {total}
                  </p>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm text-neutral-500">
                <span>Sort</span>
                <select
                  value={state.sort}
                  onChange={(event) =>
                    applyState({ ...state, sort: event.target.value, page: 1 })
                  }
                  className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {error ? (
              <div
                role="alert"
                className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
              >
                <p>{error}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setRefreshToken((value) => value + 1)}
                  className="mt-3 h-9 rounded-full"
                >
                  Try again
                </Button>
              </div>
            ) : loading ? (
              <div className="flex items-center justify-center gap-2 py-24 text-sm text-neutral-500">
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                Searching listings…
              </div>
            ) : results.length === 0 ? (
              <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
                <h3 className="font-serif text-2xl font-semibold text-neutral-900">
                  No listings match this search
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
                  No listings match your search. Try adjusting filters or the
                  map area.
                </p>
                {activeFilters.length > 0 && (
                  <div className="mx-auto mt-4 flex max-w-lg flex-wrap justify-center gap-2">
                    {activeFilters.map((label) => (
                      <span
                        key={label}
                        className="rounded-full bg-neutral-100 px-3 py-1 text-xs text-neutral-700"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button
                    type="button"
                    onClick={() =>
                      applyState({ ...EMPTY_STATE, sort: 'newest', q: '' })
                    }
                    className="h-10 rounded-full bg-neutral-900 px-5 hover:bg-neutral-800"
                  >
                    Clear all filters
                  </Button>
                  <Link
                    to="/search"
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    Browse all listings
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <ul className="mt-6 grid gap-6 sm:grid-cols-2">
                  {results.map((listing) => (
                    <ListingResultCard
                      key={listing.id}
                      listing={listing}
                      selected={focus?.id === listing.id}
                      onSelect={(picked) =>
                        focusCamera({
                          id: picked.id,
                          latitude: picked.latitude,
                          longitude: picked.longitude,
                        })
                      }
                    />
                  ))}
                </ul>

                {totalPages > 1 && (
                  <nav
                    aria-label="Search results pages"
                    className="mt-10 flex items-center justify-between gap-4 border-t border-neutral-200 pt-6"
                  >
                    <Button
                      type="button"
                      variant="outline"
                      disabled={state.page <= 1}
                      onClick={() => applyState({ ...state, page: state.page - 1 })}
                      className="h-10 gap-1.5 rounded-full border-neutral-300 px-4"
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                      Previous
                    </Button>
                    <p className="text-sm text-neutral-500">
                      Page {state.page} of {totalPages}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={state.page >= totalPages}
                      onClick={() => applyState({ ...state, page: state.page + 1 })}
                      className="h-10 gap-1.5 rounded-full border-neutral-300 px-4"
                    >
                      Next
                      <ChevronRight size={15} aria-hidden="true" />
                    </Button>
                  </nav>
                )}
              </>
            )}
          </section>

          {/* Map follows the current results. Below xl it sits above the list. */}
          <div className="order-2 lg:order-none lg:col-span-2 xl:col-span-1 xl:sticky xl:top-24 xl:self-start">
            <div className="mb-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <h2 className="text-sm font-semibold text-neutral-900">
                Find a place
              </h2>
              <div className="mt-3">
                <AddressSearchBox
                  onSelect={handleAddressSelect}
                  placeholder="Search a city, area, or address"
                />
              </div>
            </div>

            <div className="mb-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-neutral-900">
                  Search within a radius
                </h2>
                {state.radius && (
                  <button
                    type="button"
                    onClick={clearRadius}
                    className="text-xs font-medium text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
                  >
                    Clear radius
                  </button>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm text-neutral-500">
                  <span>Within</span>
                  <select
                    value={state.radius?.radiusKm ?? 5}
                    disabled={!state.radius}
                    onChange={(event) =>
                      applyRadius(
                        state.radius.latitude,
                        state.radius.longitude,
                        Number(event.target.value),
                      )
                    }
                    aria-label="Radius in kilometres"
                    className="h-9 rounded-xl border border-neutral-300 bg-white px-2 text-sm text-neutral-900 disabled:opacity-50"
                  >
                    {RADIUS_KM_OPTIONS.map((km) => (
                      <option key={km} value={km}>
                        {km} km
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => setPicking((open) => !open)}
                  aria-pressed={picking}
                  className={`h-9 rounded-xl border px-3 text-sm font-medium transition-colors ${
                    picking
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 text-neutral-800 hover:bg-neutral-50'
                  }`}
                >
                  {picking ? 'Click the map…' : 'Pick on map'}
                </button>
              </div>

              <p className="mt-2 text-xs text-neutral-500">
                {state.radius
                  ? `Center ${state.radius.latitude}, ${state.radius.longitude} · ${state.radius.radiusKm} km`
                  : 'Pick a point on the map or choose an address to start.'}
              </p>
            </div>

            <MapErrorBoundary>
              <Suspense
                fallback={
                  <div className="h-[320px] rounded-2xl border border-neutral-200 bg-neutral-100 sm:h-[380px] xl:h-[560px]" />
                }
              >
                <SearchMap
                  results={results}
                  viewBounds={state.bounds}
                  focus={focus}
                  radius={state.radius}
                  picking={picking}
                  mapView={state.mapView}
                  selectedId={focus?.id ?? null}
                  onPickCenter={(latitude, longitude) => {
                    setPicking(false);
                    applyRadius(latitude, longitude);
                  }}
                  onViewportChange={handleViewportChange}
                />
              </Suspense>
            </MapErrorBoundary>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
