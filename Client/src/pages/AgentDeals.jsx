import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import Footer from '@/components/layout/Footer';
import EmptyState from '@/components/shared/EmptyState';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const STATUS_CLASSES = {
  documents_pending: 'bg-neutral-100 text-neutral-700',
  in_progress: 'bg-blue-50 text-blue-800 border border-blue-200',
  completed: 'bg-green-50 text-green-800 border border-green-200',
  disputed: 'bg-amber-50 text-amber-800 border border-amber-200',
  cancelled: 'bg-red-50 text-red-700 border border-red-200',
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
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : '';

export default function AgentDeals() {
  const { showToast } = useToast();
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('updatedAt');
  const [order, setOrder] = useState('desc');

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      params.set('sort', sort);
      params.set('order', order);
      const { data } = await api.get(`/deals?${params.toString()}`);
      setDeals(data.deals || []);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not load deals',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status, sort, order]);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main id="main-content" className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-24 pt-28 sm:px-6 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">
          Agent deals
        </h1>
        <div className="mt-6 flex flex-wrap gap-3">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
          >
            <option value="">All statuses</option>
            <option value="documents_pending">Documents pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
            <option value="disputed">Disputed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
          >
            <option value="updatedAt">Updated</option>
            <option value="createdAt">Created</option>
          </select>
          <select
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading deals…</p>
        ) : deals.length === 0 ? (
          status ? (
            <EmptyState
              title="No deals with this status"
              description="No deals match the selected status. Choose another status to see the rest."
              actionLabel="Show all deals"
              onAction={() => setStatus('')}
            />
          ) : (
            <EmptyState
              title="No deals yet"
              description="When a buyer's offer on one of your listings is accepted, the deal appears here so you can track it to closing."
              actionLabel="View offers"
              actionTo="/agent/offers"
            />
          )
        ) : (
          <ul className="mt-6 space-y-3">
            {deals.map((deal) => (
              <li key={deal._id}>
                <Link
                  to={`/deals/${deal._id}`}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm transition-colors hover:bg-neutral-50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900">
                      {deal.listingTitle || deal.listingId}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {deal.buyerName || 'Buyer'} · Updated {formatDate(deal.updatedAt)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold text-neutral-900">
                      {formatMoney(deal.dealAmount, deal.currency)}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                        STATUS_CLASSES[deal.status] || 'bg-neutral-100 text-neutral-700'
                      }`}
                    >
                      {deal.status?.replaceAll('_', ' ')}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
