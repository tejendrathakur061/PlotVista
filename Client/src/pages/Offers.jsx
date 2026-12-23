import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const FILTERS = [
  'all',
  'pending',
  'countered',
  'accepted',
  'rejected',
  'expired',
  'withdrawn',
];

const STATUS_CLASSES = {
  pending: 'bg-neutral-100 text-neutral-700',
  countered: 'bg-amber-50 text-amber-800 border border-amber-200',
  accepted: 'bg-green-50 text-green-800 border border-green-200',
  rejected: 'bg-red-50 text-red-700 border border-red-200',
  expired: 'bg-neutral-100 text-neutral-500',
  withdrawn: 'bg-neutral-100 text-neutral-500',
};

const formatMoney = (amount, currency) => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency || 'USD'} ${amount}`;
  }
};

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(
        new Date(value),
      )
    : '';

const relativeTime = (value) => {
  if (!value) return '';
  const abs = Math.abs(Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (abs < 60) return 'just now';
  if (abs < 3600) return `${Math.round(abs / 60)} min ago`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ago`;
  if (abs < 604800) return `${Math.round(abs / 86400)} d ago`;
  return formatDate(value);
};

export default function Offers() {
  const navigate = useNavigate();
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
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
          Offers
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
          Your offers
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Track offers you have made and respond to counters.
        </p>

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
              {value === 'all' ? 'All' : value.charAt(0).toUpperCase() + value.slice(1)}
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
          <ul className="mt-8 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
            {visible.map((offer) => {
              const listing = listings[String(offer.listingId)];
              return (
                <li key={offer._id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/offers/${offer._id}`)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-900">
                        {listing?.title || 'Listing'}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        {listing?.agentName || 'Agent'} ·{' '}
                        <span title={new Date(offer.createdAt).toLocaleString()}>
                          {relativeTime(offer.createdAt)}
                        </span>
                        {listing && listing.stage !== 'active' && (
                          <span className="ml-2 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-600">
                            Listing unavailable
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-sm font-medium text-neutral-900">
                        {formatMoney(offer.offerAmount, offer.currency)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                          STATUS_CLASSES[offer.status] || 'bg-neutral-100 text-neutral-700'
                        }`}
                      >
                        {offer.status}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}