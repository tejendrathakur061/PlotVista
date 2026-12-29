import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight } from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';
import {
  OfferStatusPill,
  formatMoney,
  relativeTime,
} from '@/components/offers/OfferDetailView';

const FILTERS = [
  'all',
  'pending',
  'countered',
  'accepted',
  'rejected',
  'expired',
  'withdrawn',
];

export default function Offers() {
  const { showToast } = useToast();
  const [offers, setOffers] = useState([]);
  const [listings, setListings] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    api
      .get('/offers')
      .then(({ data }) => {
        if (active) setOffers(data.offers || []);
      })
      .catch((error) => {
        if (active) {
          showToast({
            type: 'error',
            title: 'Could not load offers',
            description: error.response?.data?.message || error.message,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const ids = [...new Set(offers.map((offer) => String(offer.listingId)))];
    ids.forEach((id) => {
      if (listings[id]) return;
      api
        .get(`/listings/${id}`)
        .then(({ data }) => {
          setListings((prev) => ({ ...prev, [id]: data.listing }));
        })
        .catch(() => {});
    });
  }, [offers]);

  const visible =
    filter === 'all' ? offers : offers.filter((offer) => offer.status === filter);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main
        id="main-content"
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-6xl">
          <BackButton to="/" label="Back" className="mb-6" />
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Offers
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                Your offers
              </h1>
              <p className="mt-2 text-sm text-neutral-500">
                Track offers you have made and respond to counters.
              </p>
            </div>
            {!loading && offers.length > 0 && (
              <p className="text-sm text-neutral-500">
                {visible.length}{' '}
                {visible.length === 1 ? 'offer' : 'offers'}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {FILTERS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                  filter === value
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
                }`}
              >
                {value === 'all'
                  ? 'All'
                  : value.charAt(0).toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="mt-10 text-sm text-neutral-500">Loading offers…</p>
          ) : visible.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                No offers yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                Make an offer from a listing detail page.
              </p>
              <Link
                to="/search"
                className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
              >
                Browse listings
              </Link>
            </div>
          ) : (
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((offer) => {
                const listing = listings[String(offer.listingId)];
                const cover = getPropertyCoverPhoto(listing);
                const unavailable = listing && listing.stage !== 'active';
                return (
                  <li key={offer._id}>
                    <Link
                      to={`/offers/${offer._id}`}
                      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900"
                    >
                      <div className="relative">
                        {cover?.url ? (
                          <img
                            src={cover.url}
                            alt=""
                            className="h-40 w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-40 w-full place-items-center bg-neutral-100 text-sm text-neutral-400">
                            No photo
                          </div>
                        )}
                        <OfferStatusPill
                          status={offer.status}
                          className="absolute right-3 top-3 shadow-sm"
                        />
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                          Your offer
                        </p>
                        <p className="mt-1 font-serif text-2xl font-semibold text-neutral-900">
                          {formatMoney(offer.offerAmount, offer.currency)}
                        </p>
                        <p className="mt-3 line-clamp-2 font-medium text-neutral-900">
                          {listing?.title || 'Listing'}
                        </p>
                        <p className="mt-1 text-xs text-neutral-500">
                          {listing?.agentName || 'Agent'} ·{' '}
                          <span title={new Date(offer.createdAt).toLocaleString()}>
                            {relativeTime(offer.createdAt)}
                          </span>
                        </p>
                        {unavailable && (
                          <span className="mt-3 inline-flex w-fit rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-medium text-neutral-600">
                            Listing unavailable
                          </span>
                        )}
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-neutral-900">
                          View offer
                          <ArrowUpRight
                            size={15}
                            aria-hidden="true"
                            className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
