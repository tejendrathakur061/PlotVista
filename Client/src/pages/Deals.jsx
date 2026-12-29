import { useEffect, useState } from 'react';
import Footer from '@/components/layout/Footer';
import EmptyState from '@/components/shared/EmptyState';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import { DealCard } from '@/components/deals/dealUi';

export default function Deals() {
  const { showToast } = useToast();
  const [deals, setDeals] = useState([]);
  const [listings, setListings] = useState({});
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

  useEffect(() => {
    const ids = [...new Set(deals.map((deal) => String(deal.listingId)))];
    ids.forEach((id) => {
      if (listings[id]) return;
      api
        .get(`/listings/${id}`)
        .then(({ data }) => {
          setListings((prev) => ({ ...prev, [id]: data.listing }));
        })
        .catch(() => {});
    });
  }, [deals]);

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
                Deals
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                My deals
              </h1>
              <p className="mt-2 text-sm text-neutral-500">
                Follow each accepted offer from documents to closing.
              </p>
            </div>
            {!loading && deals.length > 0 && (
              <p className="text-sm text-neutral-500">
                {deals.length} {deals.length === 1 ? 'deal' : 'deals'}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Filter by status"
              className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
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
              aria-label="Sort by"
              className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
            >
              <option value="updatedAt">Updated</option>
              <option value="createdAt">Created</option>
            </select>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value)}
              aria-label="Sort order"
              className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>

          {loading ? (
            <p className="mt-10 text-sm text-neutral-500">Loading deals…</p>
          ) : deals.length === 0 ? (
            <div className="mt-10">
              {status ? (
                <EmptyState
                  title="No deals with this status"
                  description="No deals match the selected status. Choose another status to see the rest."
                  actionLabel="Show all deals"
                  onAction={() => setStatus('')}
                />
              ) : (
                <EmptyState
                  title="No deals yet"
                  description="A deal starts when an offer on a listing is accepted. Your deals will appear here so you can follow the steps to closing."
                  actionLabel="Browse listings"
                  actionTo="/search"
                />
              )}
            </div>
          ) : (
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {deals.map((deal) => (
                <li key={deal._id}>
                  <DealCard
                    deal={deal}
                    listing={listings[String(deal.listingId)]}
                    otherPartyLabel="Agent"
                    otherPartyName={deal.agentName}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
