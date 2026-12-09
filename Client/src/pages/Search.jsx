import { useEffect, useMemo, useRef, useState } from 'react';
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
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import {
  PAGE_SIZE,
  SORT_OPTIONS,
  countActiveFilters,
  defaultSortFor,
  describeActiveFilters,
  parseSearchParams,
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

        <div className="mt-10 grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <aside
            className={`${filtersOpen ? 'block' : 'hidden'} lg:block`}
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

          <section aria-labelledby="results-heading">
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
                  {activeFilters.length > 0
                    ? 'These filters are active:'
                    : 'Try a different keyword, or browse every live listing.'}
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
                    <ListingResultCard key={listing.id} listing={listing} />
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
        </div>
      </main>

      <Footer />
    </div>
  );
}
