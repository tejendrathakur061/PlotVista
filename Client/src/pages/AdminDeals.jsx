import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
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

export default function AdminDeals() {
  const { showToast } = useToast();
  const [tab, setTab] = useState('disputed');
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      if (tab === 'disputed') {
        const { data } = await api.get('/admin/deals/disputed');
        setDeals(data.deals || []);
      } else {
        const { data } = await api.get('/deals');
        setDeals(data.deals || []);
      }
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
  }, [tab]);

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <h1 className="font-serif text-3xl font-semibold text-neutral-900">
          Admin deals
        </h1>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => setTab('disputed')}
            className={`h-10 rounded-full px-5 text-sm font-medium ${
              tab === 'disputed'
                ? 'bg-sky-600 text-white'
                : 'border border-neutral-300 text-neutral-800 hover:bg-neutral-50'
            }`}
          >
            Disputed
          </button>
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`h-10 rounded-full px-5 text-sm font-medium ${
              tab === 'all'
                ? 'bg-sky-600 text-white'
                : 'border border-neutral-300 text-neutral-800 hover:bg-neutral-50'
            }`}
          >
            All deals
          </button>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-neutral-500">Loading deals…</p>
        ) : deals.length === 0 ? (
          <p className="mt-6 text-sm text-neutral-500">No deals.</p>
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
                      {deal.buyerName || 'Buyer'} · {deal.agentName || 'Agent'} · Updated {formatDate(deal.updatedAt)}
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
