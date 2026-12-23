import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ImageOff } from 'lucide-react';
import api from '@/lib/api';
import { formatListingPrice } from '@/lib/listingFormat';
import { useCurrency } from '@/components/CurrencyProvider';
import { clearRecentlyViewed, readRecentlyViewed } from '@/lib/recentlyViewed';

/**
 * Stage 9 recently viewed strip.
 *
 * Guests: ids come from the browser copy and the cards are read from the public
 * recent endpoint, which only returns Active listings.
 * Buyers: the local list is merged into the server list once, then the server
 * list is the source of truth. The strip is hidden when empty or on failure.
 */
export default function RecentlyViewedStrip({ user }) {
  const { currency: displayCurrency } = useCurrency();
  const [state, setState] = useState({ status: 'loading', items: [] });
  // A guest with local entries knows a strip is coming, so space is reserved.
  const [reserveSpace] = useState(() => readRecentlyViewed().length > 0);
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    let active = true;
    const local = readRecentlyViewed();

    const load = async () => {
      try {
        if (user) {
          if (local.length > 0) {
            await api.post('/users/me/recently-viewed/merge', {
              entries: local,
            });
            clearRecentlyViewed();
          }
          const { data } = await api.get('/users/me/recently-viewed');
          if (active) {
            setState({
              status: 'ready',
              items: Array.isArray(data.items) ? data.items : [],
            });
          }
          return;
        }

        if (local.length === 0) {
          if (active) setState({ status: 'ready', items: [] });
          return;
        }

        const { data } = await api.get('/listings/recent', {
          params: { ids: local.map((entry) => entry.id).join(',') },
        });
        const byId = new Map(
          (data.results || []).map((listing) => [listing.id, listing]),
        );
        const items = local
          .map((entry) => {
            const listing = byId.get(entry.id);
            return listing ? { ...listing, viewedAt: entry.viewedAt } : null;
          })
          .filter(Boolean);

        if (active) setState({ status: 'ready', items });
      } catch {
        if (active) setState({ status: 'error', items: [] });
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [user?.id]);

  const handleClear = async () => {
    setClearing(true);
    try {
      if (user) await api.delete('/users/me/recently-viewed');
    } catch {
      // The local copy is cleared anyway; the server list is retried on the
      // next visit.
    } finally {
      clearRecentlyViewed();
      setState({ status: 'ready', items: [] });
      setConfirming(false);
      setClearing(false);
    }
  };

  if (state.status === 'loading') {
    if (!reserveSpace) return null;
    return (
      <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-4 lg:px-10">
        <div className="h-5 w-40 animate-pulse rounded bg-neutral-100" />
        <div className="mt-6 flex gap-4 overflow-hidden">
          {[0, 1, 2, 3].map((placeholder) => (
            <div key={placeholder} className="w-60 shrink-0">
              <div className="aspect-4/3 animate-pulse rounded-xl bg-neutral-100" />
              <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (state.status !== 'ready' || state.items.length === 0) return null;

  return (
    <section
      aria-labelledby="recently-viewed-heading"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 lg:px-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
            Recently viewed
          </p>
          <h2
            id="recently-viewed-heading"
            className="mt-2 font-serif text-2xl font-semibold text-neutral-900"
          >
            Pick up where you left off
          </h2>
        </div>

        {confirming ? (
          <div className="flex items-center gap-3 text-sm">
            <span className="text-neutral-500">Clear this list?</span>
            <button
              type="button"
              onClick={handleClear}
              disabled={clearing}
              className="font-medium text-neutral-900 underline underline-offset-4 disabled:opacity-60"
            >
              {clearing ? 'Clearing…' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="text-neutral-500 hover:text-neutral-900"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="text-sm text-neutral-500 underline-offset-4 transition-colors hover:text-neutral-900 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      <ul className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
        {state.items.map((listing) => (
          <li key={listing.id} className="w-60 shrink-0 snap-start sm:w-64">
            <Link
              to={`/listings/${listing.id}`}
              className="group block"
            >
              <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-neutral-100">
                {listing.coverPhotoUrl ? (
                  <img
                    src={listing.coverPhotoUrl}
                    alt={`${listing.title} cover photo`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-500">
                    <ImageOff size={20} aria-hidden="true" />
                    <span className="text-[11px] uppercase tracking-wider">
                      No photo
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-3 font-serif text-base font-semibold text-neutral-900">
                {formatListingPrice(listing.price, {
                  mode: listing.listingMode,
                  rentPeriod: listing.rentPeriod,
                  fromCurrency: listing.currency || 'USD',
                  toCurrency: displayCurrency,
                })}
              </p>
              <p className="mt-0.5 line-clamp-1 text-sm text-neutral-600">
                {listing.title}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
