import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Footer from '@/components/layout/Footer';
import SaveButton from '@/components/shared/SaveButton';
import BackButton from '@/components/shared/BackButton';
import VerifiedAgentBadge from '@/components/shared/VerifiedAgentBadge';
import VerifiedListingBadge from '@/components/shared/VerifiedListingBadge';
import { useComparison } from '@/hooks/useComparison';
import { useCurrency } from '@/components/CurrencyProvider';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import {
  formatArea,
  formatListingPrice,
  listingModeLabel,
} from '@/lib/listingFormat';
import { convert } from '@/lib/currency';
import { prettify } from '@/lib/searchParams';

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
        new Date(value),
      )
    : '—';

const coverUrl = (listing) => {
  const photos = listing?.photos || [];
  return (
    listing?.coverPhotoUrl ||
    photos[0]?.cardUrl ||
    photos[0]?.thumbnailUrl ||
    photos[0]?.url ||
    ''
  );
};

const normalize = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map((v) => String(v)).sort().join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
};

const allSame = (values) => values.every((v) => v === values[0]);

export default function Compare() {
  const { currency: displayCurrency } = useCurrency();
  const { items, remove, clear, loading: comparisonLoading } = useComparison();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOnlyDifferences, setShowOnlyDifferences] = useState(false);
  const [showAllAmenities, setShowAllAmenities] = useState(false);

  const urlIdsParam = searchParams.get('ids');
  const urlIds = urlIdsParam
    ? urlIdsParam.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 4)
    : null;
  const effectiveIds = urlIds || items;
  const isSharedView = Boolean(urlIds);

  useEffect(() => {
    let active = true;
        if (effectiveIds.length === 0) {
      setListings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    (async () => {
      const results = await Promise.all(
        effectiveIds.map(async (id) => {
          try {
            const { data } = await api.get(`/listings/${id}`);
            return data.listing;
          } catch {
            return null;
          }
        }),
      );
      if (active) {
        // Drop listings that no longer exist; keep non-Active ones with a badge.
        setListings(results.filter((item) => item !== null));
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveIds.join(',')]);

  const pricePerArea = (listing) => {
    const price = listing?.price;
    const area = listing?.area;
    if (!Number.isFinite(price) || !Number.isFinite(area) || area <= 0)
      return '—';
    const unit = listing?.areaUnit || 'sqft';
    const fromCurrency = listing?.currency || 'USD';
    const convertedPrice = convert(price, fromCurrency, displayCurrency);
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: displayCurrency,
        maximumFractionDigits: 0,
      }).format(convertedPrice / area) + ` / ${unit}`;
    } catch {
      return `${Math.round(price / area)} / ${unit}`;
    }
  };

  const rows = [
    {
      label: 'Cover photo',
      render: (l) => (
        <div className="aspect-4/3 overflow-hidden rounded-xl bg-neutral-100">
          {coverUrl(l) ? (
            <img
              src={coverUrl(l)}
              alt={l.title}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-neutral-500">
              No photo
            </div>
          )}
        </div>
      ),
      value: (l) => coverUrl(l),
    },
    {
      label: 'Title',
      render: (l) => (
        <Link
          to={`/listings/${l.id}`}
          className="font-medium text-neutral-900 underline-offset-2 hover:underline"
        >
          {l.title}
        </Link>
      ),
      value: (l) => l.title,
    },
    {
      label: 'Price',
      render: (l) => (
        <span className="font-semibold text-neutral-900">
          {formatListingPrice(l.price, {
            mode: l.listingMode,
            rentPeriod: l.rentPeriod,
            fromCurrency: l.currency || 'USD',
            toCurrency: displayCurrency,
          })}
        </span>
      ),
      value: (l) =>
        formatListingPrice(l.price, {
          mode: l.listingMode,
          rentPeriod: l.rentPeriod,
          fromCurrency: l.currency || 'USD',
          toCurrency: displayCurrency,
        }),
    },
    {
      label: 'Price per area',
      render: (l) => pricePerArea(l),
      value: (l) => pricePerArea(l),
    },
    {
      label: 'Bedrooms',
      render: (l) => (Number.isFinite(l.bedrooms) ? l.bedrooms : '—'),
      value: (l) => (Number.isFinite(l.bedrooms) ? l.bedrooms : '—'),
    },
    {
      label: 'Bathrooms',
      render: (l) => (Number.isFinite(l.bathrooms) ? l.bathrooms : '—'),
      value: (l) => (Number.isFinite(l.bathrooms) ? l.bathrooms : '—'),
    },
    {
      label: 'Area',
      render: (l) =>
        l.area ? `${l.area} ${l.areaUnit || 'sqft'}` : '—',
      value: (l) => (l.area ? `${l.area} ${l.areaUnit || 'sqft'}` : '—'),
    },
    {
      label: 'Property type',
      render: (l) => (l.propertyType ? prettify(l.propertyType) : '—'),
      value: (l) => (l.propertyType ? prettify(l.propertyType) : '—'),
    },
    {
      label: 'Furnishing',
      render: (l) => (l.furnishing ? prettify(l.furnishing) : '—'),
      value: (l) => (l.furnishing ? prettify(l.furnishing) : '—'),
    },
    {
      label: 'Amenities',
      render: (l) => {
        const amenities = (l.amenities || []).map((a) => prettify(a));
        if (amenities.length === 0) return '—';
        const visible = showAllAmenities ? amenities : amenities.slice(0, 6);
        const hiddenCount = amenities.length - visible.length;
        return (
          <span>
            {visible.join(', ')}
            {hiddenCount > 0 && !showAllAmenities && (
              <button
                type="button"
                onClick={() => setShowAllAmenities(true)}
                className="ml-1 text-xs text-neutral-500 underline"
              >
                +{hiddenCount} more
              </button>
            )}
          </span>
        );
      },
      value: (l) =>
        (l.amenities || []).length > 0
          ? (l.amenities || []).slice().sort().join(', ')
          : '—',
    },
    {
      label: 'Location',
      render: (l) => l.address || 'Location on request',
      value: (l) => l.address || 'Location on request',
    },
    {
      label: 'Listed',
      render: (l) => formatDate(l.approvedAt || l.createdAt),
      value: (l) => formatDate(l.approvedAt || l.createdAt),
    },
    {
      label: 'Agent',
      render: (l) => l.agentName || '—',
      value: (l) => l.agentName || '—',
    },
    {
      label: 'Verified agent',
      render: (l) => <VerifiedAgentBadge verified={l.isVerifiedAgent} />,
      value: (l) => (l.isVerifiedAgent ? 'Yes' : 'No'),
    },
    {
      label: 'Verified listing',
      render: (l) => <VerifiedListingBadge verified={l.isVerifiedListing} />,
      value: (l) => (l.isVerifiedListing ? 'Yes' : 'No'),
    },
    {
      label: 'Rating',
      render: (l) =>
        l.reviewSummary?.reviewCount > 0
          ? `${(l.reviewSummary.averageRating || 0).toFixed(1)} / 5`
          : '—',
      value: (l) =>
        l.reviewSummary?.reviewCount > 0
          ? (l.reviewSummary.averageRating || 0).toFixed(1)
          : '—',
    },
    {
      label: 'Reviews',
      render: (l) => (l.reviewSummary?.reviewCount || 0),
      value: (l) => (l.reviewSummary?.reviewCount || 0),
    },
  ];

  const visibleRows = showOnlyDifferences
    ? rows.filter((row) => {
        const vals = listings.map((l) => normalize(row.value(l)));
        return !allSame(vals);
      })
    : rows;

  if (loading || comparisonLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main id="main-content" className="mx-auto flex-1 max-w-6xl px-4 sm:px-6 pb-24 pt-28">
          <p className="text-sm text-neutral-500">Loading comparison…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (effectiveIds.length === 0) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main id="main-content" className="mx-auto flex flex-1 flex-col items-center justify-center max-w-3xl px-4 sm:px-6 pb-24 pt-28 text-center">
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            No listings to compare
          </h1>
          <p className="mt-3 text-sm text-neutral-500">
            Add listings from search results or a listing page to compare them
            side by side.
          </p>
          <Link
            to="/search"
            className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
          >
            Browse listings
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto flex-1 max-w-6xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/search" label="Back to search" className="mb-6" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
              Comparison
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
              Compare listings
            </h1>
            <p className="mt-2 text-sm text-neutral-500">
              {listings.length} of {effectiveIds.length} loaded
              {listings.length < effectiveIds.length && (
                <span className="ml-2 text-neutral-500">
                  (some listings are unavailable or could not be loaded)
                </span>
              )}
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Prices are shown in your selected currency. Mixed area units are shown with their own units (no conversion).
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-neutral-600">
              <input
                type="checkbox"
                checked={showOnlyDifferences}
                onChange={(e) => setShowOnlyDifferences(e.target.checked)}
              />
              Show only differences
            </label>
            <button
              type="button"
              onClick={() => {
                if (isSharedView) navigate('/compare');
                else if (window.confirm('Clear all listings from comparison?')) clear();
              }}
              className="inline-flex h-9 items-center rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={async () => {
                const sorted = [...effectiveIds].sort();
                const url = `${window.location.origin}/compare?ids=${sorted.join(',')}`;
                try {
                  await navigator.clipboard.writeText(url);
                  showToast({ type: 'success', title: 'Link copied' });
                } catch {
                  showToast({ type: 'error', title: 'Could not copy link' });
                }
              }}
              className="inline-flex h-9 items-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700"
            >
              Share comparison
            </button>
          </div>
        </div>

        {listings.length === 1 && !isSharedView && (
          <p className="mt-4 text-sm text-neutral-500">
            Add more listings to compare.
          </p>
        )}

        <div className="mt-8 overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <th scope="col" className="sticky left-0 z-10 bg-white px-4 py-3 text-left text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
                  Attribute
                </th>
                {listings.map((listing) => (
                  <th
                    key={listing.id}
                    scope="col"
                    className="min-w-[16rem] px-4 py-3 text-left align-top"
                  >
                    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/listings/${listing.id}`}
                          className="line-clamp-2 font-serif text-lg font-semibold text-neutral-900 hover:underline"
                        >
                          {listing.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            if (isSharedView) {
                              const next = effectiveIds.filter((id) => id !== listing.id);
                              if (next.length === 0) navigate('/compare');
                              else setSearchParams({ ids: next.join(',') });
                            } else {
                              remove(listing.id);
                            }
                          }}
                          aria-label="Remove from comparison"
                          className="grid size-7 place-items-center rounded-full text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
                        >
                          ×
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-neutral-500">
                        {listingModeLabel(listing.listingMode)}
                      </p>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row) => {
                const values = listings.map((l) => normalize(row.value(l)));
                const same = allSame(values) && listings.length > 1;
                return (
                  <tr key={row.label} className="border-t border-neutral-100">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-3 text-left text-sm font-medium text-neutral-500">
                      {row.label}
                    </th>
                    {listings.map((listing) => (
                      <td
                        key={listing.id}
                        className={`px-4 py-3 text-sm ${
                          same ? 'text-neutral-500' : 'text-neutral-900'
                        }`}
                      >
                        {row.render(listing)}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t border-neutral-200">
                <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-3 text-left text-sm font-medium text-neutral-500">
                  Actions
                </th>
                {listings.map((listing) => (
                  <td key={listing.id} className="px-4 py-3">
                    <div className="flex flex-col gap-2">
                      <Link
                        to={`/listings/${listing.id}`}
                        className="inline-flex h-9 items-center justify-center rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700"
                      >
                        View detail
                      </Link>
                      <SaveButton
                        listingId={listing.id}
                        title={listing.title}
                        variant="detail"
                      />
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </main>
      <Footer />
    </div>
  );
}
