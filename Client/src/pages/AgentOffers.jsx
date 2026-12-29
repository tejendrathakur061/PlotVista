import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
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

const STATUSES = [
  'all',
  'pending',
  'countered',
  'accepted',
  'rejected',
  'expired',
  'withdrawn',
];

export default function AgentOffers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const [offers, setOffers] = useState([]);
  const [listings, setListings] = useState({});
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [listingFilter, setListingFilter] = useState(
    searchParams.get('listingId') || 'all',
  );
  const [sort, setSort] = useState('date-desc');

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

  const listingOptions = useMemo(() => {
    const map = new Map();
    offers.forEach((offer) => {
      const key = String(offer.listingId);
      if (!map.has(key)) {
        map.set(key, offer.listingTitle || `Listing ${key.slice(-6)}`);
      }
    });
    return [...map.entries()];
  }, [offers]);

  const pendingCount = offers.filter((offer) => offer.status === 'pending').length;

  const visible = useMemo(() => {
    let result = offers;
    if (statusFilter !== 'all') {
      result = result.filter((offer) => offer.status === statusFilter);
    }
    if (listingFilter !== 'all') {
      result = result.filter(
        (offer) => String(offer.listingId) === String(listingFilter),
      );
    }
    const sorted = [...result].sort((a, b) => {
      if (sort === 'amount-asc') return a.offerAmount - b.offerAmount;
      if (sort === 'amount-desc') return b.offerAmount - a.offerAmount;
      if (sort === 'date-asc') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    return sorted;
  }, [offers, statusFilter, listingFilter, sort]);

  const changeListingFilter = (value) => {
    setListingFilter(value);
    if (value === 'all') {
      searchParams.delete('listingId');
    } else {
      searchParams.set('listingId', value);
    }
    setSearchParams(searchParams);
  };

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
                Agent
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                Offers
              </h1>
              <p className="mt-2 text-sm text-neutral-500">
                Review offers on your listings.
              </p>
            </div>
            {pendingCount > 0 && (
              <span className="inline-flex items-center rounded-full bg-sky-600 px-3 py-1 text-sm font-medium text-white">
                {pendingCount} pending
              </span>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="h-10 rounded-full border border-neutral-300 bg-white px-3.5 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'all'
                    ? 'All statuses'
                    : status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={listingFilter}
              onChange={(event) => changeListingFilter(event.target.value)}
              className="h-10 max-w-full rounded-full border border-neutral-300 bg-white px-3.5 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            >
              <option value="all">All listings</option>
              {listingOptions.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>

            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
              className="h-10 rounded-full border border-neutral-300 bg-white px-3.5 text-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            >
              <option value="date-desc">Newest first</option>
              <option value="date-asc">Oldest first</option>
              <option value="amount-desc">Highest amount</option>
              <option value="amount-asc">Lowest amount</option>
            </select>
          </div>

          {loading ? (
            <p className="mt-10 text-sm text-neutral-500">Loading offers…</p>
          ) : visible.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                No offers yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                Offers on your listings will appear here.
              </p>
            </div>
          ) : (
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((offer) => {
                const listing = listings[String(offer.listingId)];
                const cover = getPropertyCoverPhoto(listing);
                const title = listing?.title || offer.listingTitle || 'Listing';
                const multipleOffers =
                  offers.filter(
                    (item) =>
                      String(item.buyerId) === String(offer.buyerId) &&
                      String(item.listingId) === String(offer.listingId),
                  ).length > 1;
                return (
                  <li key={offer._id}>
                    <Link
                      to={`/agent/offers/${offer._id}`}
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
                          Offer from {offer.buyerName || 'Buyer'}
                        </p>
                        <p className="mt-1 font-serif text-2xl font-semibold text-neutral-900">
                          {formatMoney(offer.offerAmount, offer.currency)}
                        </p>
                        <p className="mt-3 line-clamp-2 font-medium text-neutral-900">
                          {title}
                        </p>
                        <p
                          className="mt-1 text-xs text-neutral-500"
                          title={new Date(offer.createdAt).toLocaleString()}
                        >
                          Submitted {relativeTime(offer.createdAt)}
                        </p>
                        {multipleOffers && (
                          <span className="mt-3 inline-flex w-fit rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800">
                            Multiple offers
                          </span>
                        )}
                        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-medium text-neutral-900">
                          Review offer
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
