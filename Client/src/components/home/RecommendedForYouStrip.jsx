import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Bath, Bed, Building2, ImageOff, Maximize, X } from 'lucide-react';
import api from '@/lib/api';
import { formatArea, formatListingPrice } from '@/lib/listingFormat';
import { useCurrency } from '@/components/CurrencyProvider';
import { prettify } from '@/lib/searchParams';

/**
 * Stage 5 home-page strip.
 *
 * - Buyers only: guests see nothing, including no loading placeholder.
 * - Hidden while empty and on failure; recommendations are optional.
 * - Horizontal overflow scroll with snap is used instead of arrow buttons,
 *   matching the recently-viewed strip.
 * - The reason chip opens a small "Why this?" popover with up to 3 safe
 *   buyer-only signal bullets.
 */
const formatReasonChip = (reason) => {
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (!text) return '';

  const savedSearch = text.match(
    /^Matches your saved search ['"“](.+)['"”]$/,
  );
  if (savedSearch) return `Matches your saved search '${savedSearch[1]}'`;

  if (/^Because you viewed /i.test(text)) {
    return 'Because you viewed similar listings';
  }
  if (/^Because you saved /i.test(text)) {
    return 'Because you saved similar listings';
  }
  if (/^Because you inquired /i.test(text)) {
    return 'Because you inquired about similar listings';
  }
  if (/^Because you scheduled a viewing /i.test(text)) {
    return 'Because you scheduled a viewing for similar listings';
  }
  if (/^Because you made an offer /i.test(text)) {
    return 'Because you made an offer on similar listings';
  }
  return text;
};

function SkeletonCard() {
  return (
    <li className="w-64 shrink-0 snap-start sm:w-72" aria-hidden="true">
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
        <div className="aspect-4/3 animate-pulse bg-neutral-100" />
        <div className="space-y-3 p-5">
          <div className="h-5 w-28 animate-pulse rounded bg-neutral-100" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-neutral-100" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-neutral-100" />
          <div className="h-6 w-40 animate-pulse rounded-full bg-neutral-100" />
        </div>
      </div>
    </li>
  );
}

export default function RecommendedForYouStrip({ user }) {
  const { currency: displayCurrency } = useCurrency();
  const buyerId = user?.role === 'buyer' ? user.id || user._id : null;
  const [state, setState] = useState({
    status: 'loading',
    buyerId: null,
    items: [],
  });
  const [openReasonId, setOpenReasonId] = useState(null);
  const [dismissingIds, setDismissingIds] = useState(() => new Set());
  const hoverOpenedId = useRef(null);

  useEffect(() => {
    if (!buyerId) return undefined;

    let active = true;
    api
      .get('/recommendations')
      .then(({ data }) => {
        if (!active) return;
        setState({
          status: 'ready',
          buyerId,
          items: Array.isArray(data?.items) ? data.items : [],
        });
      })
      .catch(() => {
        // Recommendations are optional, so hide the strip without an error.
        if (active) setState({ status: 'error', buyerId, items: [] });
      });

    return () => {
      active = false;
    };
  }, [buyerId]);

  if (!buyerId) return null;

  const handleDismiss = async (listingId) => {
    if (dismissingIds.has(listingId)) return;
    setOpenReasonId((current) => (current === listingId ? null : current));
    setDismissingIds((current) => new Set(current).add(listingId));

    try {
      await api.post(`/recommendations/${listingId}/dismiss`, {
        reason: 'not interested',
      });
      window.setTimeout(() => {
        setState((previous) =>
          previous.buyerId === buyerId
            ? {
                ...previous,
                items: previous.items.filter(
                  (item) => item?.listing?.id !== listingId,
                ),
              }
            : previous,
        );
        setDismissingIds((current) => {
          const next = new Set(current);
          next.delete(listingId);
          return next;
        });
      }, 220);
    } catch {
      setDismissingIds((current) => {
        const next = new Set(current);
        next.delete(listingId);
        return next;
      });
    }
  };

  const visibleState =
    state.buyerId === buyerId
      ? state
      : { status: 'loading', buyerId, items: [] };

  if (visibleState.status === 'loading') {
    return (
      <section
        aria-label="Recommended for you"
        aria-busy="true"
        className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-16"
      >
        <div className="h-3 w-20 animate-pulse rounded bg-neutral-100" />
        <div className="mt-3 h-8 w-56 animate-pulse rounded bg-neutral-100" />
        <ul className="mt-6 flex gap-5 overflow-hidden px-1 pb-4 pt-1">
          {[0, 1, 2, 3].map((placeholder) => (
            <SkeletonCard key={placeholder} />
          ))}
        </ul>
      </section>
    );
  }

  if (visibleState.status !== 'ready' || visibleState.items.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="recommended-for-you-heading"
      className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-16"
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpenReasonId(null);
      }}
    >
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
          For you
        </p>
        <h2
          id="recommended-for-you-heading"
          className="mt-2 font-logo text-2xl font-semibold tracking-tight text-neutral-900 sm:text-3xl"
        >
          Recommended for you
        </h2>
      </div>

      <ul className="mt-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pb-4 pt-1">
        {visibleState.items.map((item) => {
          const listing = item?.listing;
          if (!listing?.id) return null;

          const area = formatArea(listing.area, listing.areaUnit);
          const reason = formatReasonChip(item.reason);
          const explanation = Array.isArray(item.explanation)
            ? item.explanation
                .filter((line) => typeof line === 'string' && line.trim())
                .slice(0, 3)
            : [];
          const hasExplanation = explanation.length > 0;
          const isReasonOpen = openReasonId === listing.id;
          const isDismissing = dismissingIds.has(listing.id);
          const popoverId = `recommendation-why-${listing.id}`;
          const chipClass =
            'inline-flex max-w-full items-center rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-neutral-500';

          return (
            <li
              key={listing.id}
              className={`w-64 shrink-0 snap-start transition-all duration-200 sm:w-72 ${
                isDismissing
                  ? 'pointer-events-none scale-95 opacity-0'
                  : 'opacity-100'
              }`}
            >
              <div className="relative flex h-full flex-col rounded-xl border border-neutral-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-md">
                <button
                  type="button"
                  onClick={() => handleDismiss(listing.id)}
                  disabled={isDismissing}
                  aria-label={`Dismiss ${listing.title}`}
                  title="Dismiss recommendation"
                  className="absolute right-3 top-3 z-20 flex size-7 items-center justify-center rounded-full bg-white/95 text-neutral-500 shadow-sm transition-colors hover:text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2"
                >
                  <X size={14} aria-hidden="true" />
                </button>
                <Link
                  to={`/listings/${listing.id}`}
                  className="group flex flex-1 flex-col rounded-t-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-inset"
                >
                  <div className="relative aspect-4/3 overflow-hidden rounded-t-xl bg-neutral-100">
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

                  <div className="flex flex-1 flex-col p-5 pb-3">
                    <p className="font-serif text-xl font-semibold text-neutral-900">
                      {formatListingPrice(listing.price, {
                        mode: listing.listingMode,
                        rentPeriod: listing.rentPeriod,
                        fromCurrency: listing.currency || 'USD',
                        toCurrency: displayCurrency,
                      })}
                    </p>
                    <h3 className="mt-1 line-clamp-1 font-serif text-base font-semibold text-neutral-900">
                      {listing.title}
                    </h3>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
                      {Number.isFinite(listing.bedrooms) && (
                        <span className="flex items-center gap-1">
                          <Bed size={13} aria-hidden="true" />
                          {listing.bedrooms} beds
                        </span>
                      )}
                      {Number.isFinite(listing.bathrooms) && (
                        <span className="flex items-center gap-1">
                          <Bath size={13} aria-hidden="true" />
                          {listing.bathrooms} baths
                        </span>
                      )}
                      {area && (
                        <span className="flex items-center gap-1">
                          <Maximize size={13} aria-hidden="true" />
                          {area}
                        </span>
                      )}
                      {listing.propertyType && (
                        <span className="flex items-center gap-1">
                          <Building2 size={13} aria-hidden="true" />
                          {prettify(listing.propertyType)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>

                {reason && (
                  <div
                    className="relative px-5 pb-5 pt-1"
                    onMouseEnter={() => {
                      if (!hasExplanation) return;
                      hoverOpenedId.current = listing.id;
                      setOpenReasonId(listing.id);
                    }}
                    onMouseLeave={() => {
                      if (!hasExplanation) return;
                      hoverOpenedId.current = null;
                      setOpenReasonId((current) =>
                        current === listing.id ? null : current,
                      );
                    }}
                  >
                    {hasExplanation ? (
                      <button
                        type="button"
                        title={item.reason}
                        aria-expanded={isReasonOpen}
                        aria-controls={popoverId}
                        onClick={() => {
                          // A mouse click follows mouseenter. Keep the popover
                          // open in that case instead of toggling it closed.
                          if (
                            hoverOpenedId.current === listing.id &&
                            openReasonId === listing.id
                          ) {
                            hoverOpenedId.current = null;
                            setOpenReasonId(listing.id);
                            return;
                          }
                          setOpenReasonId((current) =>
                            current === listing.id ? null : listing.id,
                          );
                        }}
                        className={`${chipClass} cursor-pointer transition-colors hover:border-neutral-300 hover:text-neutral-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2`}
                      >
                        <span className="truncate">{reason}</span>
                      </button>
                    ) : (
                      <span title={item.reason} className={chipClass}>
                        <span className="truncate">{reason}</span>
                      </span>
                    )}

                    {hasExplanation && isReasonOpen && (
                      <div
                        id={popoverId}
                        role="tooltip"
                        className="absolute bottom-full left-4 right-4 z-20 mb-2 rounded-lg border border-neutral-200 bg-white p-3 text-left shadow-lg"
                      >
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          Why this?
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {explanation.map((line, index) => (
                            <li
                              key={`${listing.id}-reason-${index}`}
                              className="flex gap-1.5 text-xs leading-relaxed text-neutral-600"
                            >
                              <span aria-hidden="true">•</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
