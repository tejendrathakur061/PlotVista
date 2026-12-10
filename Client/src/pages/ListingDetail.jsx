import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  MapPin,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ListingMap from '@/components/listing/ListingMap';
import api from '@/lib/api';
import { recordListingView } from '@/lib/recentlyViewed';
import {
  formatArea,
  formatListingPrice,
  listingModeLabel,
} from '@/lib/listingFormat';
import { prettify } from '@/lib/searchParams';

const galleryUrls = (listing) => {
  const photos = (listing.photos || [])
    .map((photo) => photo.cardUrl || photo.thumbnailUrl || photo.url)
    .filter(Boolean);
  if (photos.length > 0) return photos;
  return listing.coverPhotoUrl ? [listing.coverPhotoUrl] : [];
};

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
        new Date(value),
      )
    : null;

const hasCoordinates = (latitude, longitude) =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude) &&
  longitude >= -180 &&
  longitude <= 180;

const navButtonClasses =
  'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-neutral-900 shadow-md backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 disabled:cursor-not-allowed disabled:opacity-40';

function Gallery({ photos, title }) {
  const [index, setIndex] = useState(0);
  const count = photos.length;
  const active = count > 0 ? Math.min(index, count - 1) : 0;

  const step = (delta) =>
    setIndex((current) => {
      const base = count > 0 ? Math.min(current, count - 1) : 0;
      return (base + delta + count) % count;
    });

  useEffect(() => {
    if (count < 2) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const delta = event.key === 'ArrowLeft' ? -1 : 1;
      setIndex((current) => {
        const base = Math.min(current, count - 1);
        return (base + delta + count) % count;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [count]);

  if (count === 0) {
    return (
      <div className="flex aspect-3/2 flex-col items-center justify-center gap-2 rounded-2xl bg-neutral-100 text-neutral-400">
        <ImageOff size={26} aria-hidden="true" />
        <span className="text-xs uppercase tracking-[0.18em]">
          Photos coming soon
        </span>
      </div>
    );
  }

  return (
    <div>
      <div
        className="group relative overflow-hidden rounded-2xl bg-neutral-100"
        role="region"
        aria-roledescription="carousel"
        aria-label={`${title} photos`}
      >
        <div className="aspect-3/2 max-h-[540px] w-full">
          <img
            key={photos[active]}
            src={photos[active]}
            alt={`${title} photo ${active + 1} of ${count}`}
            className="h-full w-full object-cover"
          />
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous photo"
              className={`${navButtonClasses} left-3 sm:left-4`}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next photo"
              className={`${navButtonClasses} right-3 sm:right-4`}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-neutral-950/60 px-3 py-1 text-xs font-medium tabular-nums text-white backdrop-blur sm:bottom-4 sm:right-4">
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {photos.map((url, position) => (
            <button
              key={`${url}-${position}`}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === active}
              className={`aspect-3/2 w-24 shrink-0 overflow-hidden rounded-lg bg-neutral-100 ring-2 transition ${
                position === active
                  ? 'ring-neutral-900'
                  : 'opacity-65 ring-transparent hover:opacity-100'
              }`}
            >
              <img src={url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function DetailList({ rows }) {
  if (rows.length === 0) return null;
  const half = Math.ceil(rows.length / 2);
  const columns = [rows.slice(0, half), rows.slice(half)];

  return (
    <dl className="grid gap-x-12 sm:grid-cols-2">
      {columns.map((column, columnIndex) => (
        <div
          key={columnIndex}
          className="divide-y divide-neutral-100 border-b border-neutral-100 last:border-b-0 sm:border-b-0"
        >
          {column.map(([label, value]) => (
            <div
              key={label}
              className="flex items-baseline justify-between gap-6 py-3.5"
            >
              <dt className="text-sm text-neutral-500">{label}</dt>
              <dd className="text-right text-sm font-medium text-neutral-900">
                {value}
              </dd>
            </div>
          ))}
        </div>
      ))}
    </dl>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // The loaded id doubles as the loading flag, so the effect never sets state
  // synchronously: until the response for this id arrives we are loading.
  const [request, setRequest] = useState({
    id: null,
    listing: null,
    error: '',
    notFound: false,
  });
  const loading = request.id !== id;
  const listing = loading ? null : request.listing;
  const { error, notFound } = request;

  useEffect(() => {
    let active = true;

    api
      .get(`/listings/${id}`)
      .then(({ data }) => {
        if (active) {
          setRequest({ id, listing: data.listing, error: '', notFound: false });
          // Recent means "opened the listing", so it is recorded here only.
          recordListingView(id);
        }
      })
      .catch((requestError) => {
        if (!active) return;
        setRequest({
          id,
          listing: null,
          error:
            requestError.response?.status === 404
              ? ''
              : requestError.response?.data?.message ||
                requestError.message ||
                'Unable to load this listing.',
          notFound: requestError.response?.status === 404,
        });
      });

    return () => {
      active = false;
    };
  }, [id]);

  const photos = listing ? galleryUrls(listing) : [];
  const area = listing ? formatArea(listing.area, listing.areaUnit) : null;
  const listedOn = listing ? formatDate(listing.approvedAt) : null;
  const isRent = listing?.listingMode === 'rent';
  const address = listing?.address || null;
  const reference = listing ? listing.id.slice(-6).toUpperCase() : null;
  const hasMap =
    listing && hasCoordinates(listing.latitude, listing.longitude);

  const mapLink =
    listing && !loading
      ? hasMap
        ? `https://www.google.com/maps/search/?api=1&query=${listing.latitude},${listing.longitude}`
        : address
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
          : null
      : null;

  // Only facts that are not already stated in the header, sidebar or map.
  const detailRows = listing
    ? [
        ['Property type', listing.propertyType ? prettify(listing.propertyType) : null],
        [
          'Bedrooms',
          Number.isFinite(listing.bedrooms) ? String(listing.bedrooms) : null,
        ],
        [
          'Bathrooms',
          Number.isFinite(listing.bathrooms) ? String(listing.bathrooms) : null,
        ],
        ['Area', area],
        ['Furnishing', listing.furnishing ? prettify(listing.furnishing) : null],
        isRent && Number.isFinite(listing.deposit)
          ? ['Deposit', formatListingPrice(listing.deposit)]
          : null,
        isRent && Number.isFinite(listing.maintenance)
          ? ['Maintenance', formatListingPrice(listing.maintenance)]
          : null,
        ['Listed', listedOn],
        ['Reference', reference],
      ].filter((row) => row && row[1])
    : [];

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-28 lg:px-10">
        {/* Back returns to the exact search URL (filters, page, map view). */}
        <Link
          to="/search"
          onClick={(event) => {
            if (location.key && location.key !== 'default') {
              event.preventDefault();
              navigate(-1);
            }
          }}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to search
        </Link>

        {loading && (
          <p role="status" className="py-24 text-center text-sm text-neutral-500">
            Loading listing…
          </p>
        )}

        {!loading && error && (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        {!loading && notFound && (
          <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-20 text-center">
            <h1 className="font-serif text-3xl font-semibold text-neutral-900">
              This listing is no longer available
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-neutral-500">
              It may have been withdrawn, sold, or rented. Only live listings
              appear on PlotVista.
            </p>
            <Link
              to="/search"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-neutral-900 px-5 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Browse live listings
            </Link>
          </div>
        )}

        {!loading && listing && (
          <article className="mt-5">
            <header className="border-b border-neutral-200 pb-8">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                {listingModeLabel(listing.listingMode)}
              </p>
              <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight text-neutral-900 sm:text-5xl">
                {listing.title}
              </h1>
              <p className="mt-3 flex items-center gap-1.5 text-sm text-neutral-500">
                <MapPin size={15} aria-hidden="true" />
                {address || 'Location available on request'}
              </p>
            </header>

            <div className="mt-8">
              <Gallery key={listing.id} photos={photos} title={listing.title} />
            </div>

            {detailRows.length > 0 && (
              <section className="mt-8 rounded-2xl border border-neutral-200 px-6 py-3 sm:px-8">
                <DetailList rows={detailRows} />
              </section>
            )}

            <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="space-y-10">
                {listing.description && (
                  <section className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 pl-7 sm:p-8 sm:pl-9">
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-6 left-0 w-[3px] rounded-full bg-neutral-900"
                    />
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                      About this home
                    </p>
                    <h2 className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                      The space, in the owner's words
                    </h2>
                    <div className="mt-4 space-y-4">
                      {listing.description
                        .split(/\n\s*\n/)
                        .filter((paragraph) => paragraph.trim())
                        .map((paragraph, index) => (
                          <p
                            key={index}
                            className={`whitespace-pre-wrap leading-7 ${
                              index === 0
                                ? 'text-[17px] text-neutral-700'
                                : 'text-[15px] text-neutral-600'
                            }`}
                          >
                            {paragraph.trim()}
                          </p>
                        ))}
                    </div>
                  </section>
                )}

                {listing.neighborhoodNotes && (
                  <section className="relative overflow-hidden rounded-3xl bg-neutral-900 p-6 text-white sm:p-8">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-14 -top-14 size-44 rounded-full bg-white/5"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-20 -left-10 size-52 rounded-full bg-white/[0.03]"
                    />
                    <div className="relative">
                      <div className="flex items-center gap-2 text-neutral-400">
                        <MapPin size={14} aria-hidden="true" />
                        <p className="text-[11px] font-medium uppercase tracking-[0.18em]">
                          {address || 'Local area'}
                        </p>
                      </div>
                      <h2 className="mt-2 font-serif text-2xl font-semibold text-white">
                        The neighborhood
                      </h2>
                      <p className="mt-4 whitespace-pre-wrap text-[15px] leading-7 text-neutral-300">
                        {listing.neighborhoodNotes}
                      </p>
                    </div>
                  </section>
                )}

                {(listing.amenities || []).length > 0 && (
                  <section className="rounded-3xl border border-neutral-200 bg-neutral-50/60 p-6 sm:p-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                        Amenities
                      </h2>
                      <span className="text-xs font-medium text-neutral-400">
                        {listing.amenities.length} included
                      </span>
                    </div>
                    <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {listing.amenities.map((amenity) => (
                        <li
                          key={amenity}
                          className="flex items-center gap-2.5 rounded-xl border border-neutral-200/80 bg-white px-3.5 py-2.5 text-sm text-neutral-700 transition-colors hover:border-neutral-300"
                        >
                          <span
                            aria-hidden="true"
                            className="grid size-5 shrink-0 place-items-center rounded-full bg-neutral-900 text-white"
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                          {prettify(amenity)}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                      Location
                    </h2>
                    {mapLink && (
                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                      >
                        Open in Google Maps
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-neutral-500">
                    {address || 'Exact address available on request.'}
                  </p>
                  {hasMap ? (
                    <div className="mt-4">
                      <ListingMap
                        latitude={listing.latitude}
                        longitude={listing.longitude}
                        title={listing.title}
                        address={address}
                      />
                    </div>
                  ) : (
                    <p className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-6 py-8 text-center text-sm text-neutral-500">
                      The agent has not placed a map pin for this listing yet.
                    </p>
                  )}
                </section>
              </div>

              <aside className="order-first self-start lg:order-none lg:sticky lg:top-24">
                <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                  <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-400">
                    {isRent ? 'Monthly rent' : 'Asking price'}
                  </p>
                  <p className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                    {formatListingPrice(listing.price, {
                      mode: listing.listingMode,
                      rentPeriod: listing.rentPeriod,
                    })}
                  </p>

                  <div className="mt-5 space-y-2.5 border-t border-neutral-100 pt-5">
                    <Link
                      to="/search"
                      className="inline-flex h-11 w-full items-center justify-center rounded-full bg-neutral-900 text-sm font-medium text-white transition-colors hover:bg-neutral-800"
                    >
                      See similar listings
                    </Link>
                  </div>

                  <p className="mt-5 text-xs leading-5 text-neutral-400">
                    Listed by a PlotVista agent. Only live listings appear on
                    PlotVista.
                  </p>
                </div>
              </aside>
            </div>
          </article>
        )}
      </main>
      <Footer />
    </div>
  );
}
