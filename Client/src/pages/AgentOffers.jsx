import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const STATUSES = [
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

export default function AgentOffers() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();
  const [offers, setOffers] = useState([]);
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
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
              Agent
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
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
            className="h-9 rounded-full border border-neutral-300 px-3 text-sm text-neutral-800"
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status === 'all' ? 'All statuses' : status}
              </option>
            ))}
          </select>

          <select
            value={listingFilter}
            onChange={(event) => changeListingFilter(event.target.value)}
            className="h-9 rounded-full border border-neutral-300 px-3 text-sm text-neutral-800"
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
            className="h-9 rounded-full border border-neutral-300 px-3 text-sm text-neutral-800"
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
          <ul className="mt-8 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
            {visible.map((offer) => (
              <li key={offer._id}>
                <button
                  type="button"
                  onClick={() => navigate(`/agent/offers/${offer._id}`)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-neutral-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-neutral-900">
                      {offer.buyerName || 'Buyer'} ·{' '}
                      {offer.listingTitle || 'Listing'}
                    </p>
                    <p
                      className="mt-1 text-xs text-neutral-500"
                      title={new Date(offer.createdAt).toLocaleString()}
                    >
                      {relativeTime ? relativeTime(offer.createdAt) : formatDate(offer.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-medium text-neutral-900">
                      {formatMoney(offer.offerAmount, offer.currency)}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                        STATUS_CLASSES[offer.status] ||
                        'bg-neutral-100 text-neutral-700'
                      }`}
                    >
                      {offer.status}
                    </span>
                    {offers.filter(
                      (item) =>
                        String(item.buyerId) === String(offer.buyerId) &&
                        String(item.listingId) === String(offer.listingId),
                    ).length > 1 && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 border border-amber-200">
                        Multiple offers
                      </span>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}