import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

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
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : '';

const relativeTime = (value) => {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return 'just now';
  if (abs < 3600) return `${Math.round(abs / 60)} min ago`;
  if (abs < 86400) return `${Math.round(abs / 3600)} h ago`;
  if (abs < 604800) return `${Math.round(abs / 86400)} d ago`;
  return formatDate(value);
};

export default function OfferDetail() {
  const { id } = useParams();
  const { showToast } = useToast();
  const { user } = useAuth();
  const [offer, setOffer] = useState(null);
  const [listing, setListing] = useState(null);
  const [chain, setChain] = useState([]);
  const [deal, setDeal] = useState(null);
  const [dealLoading, setDealLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/offers/${id}`);
      setOffer(data.offer);
      setDealLoading(true);
      try {
        const dealResponse = await api.get(`/deals/by-offer/${id}`);
        setDeal(dealResponse.data.deal);
      } catch {
        setDeal(null);
      } finally {
        setDealLoading(false);
      }
      const chainResponse = await api.get(`/offers/${id}/chain`);
      setChain(chainResponse.data.chain || chainResponse.data.offers || []);
      if (data.offer?.listingId) {
        const listingResponse = await api.get(`/listings/${data.offer.listingId}`);
        setListing(listingResponse.data.listing);
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not load offer',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get(`/offers/${id}`);
        if (!active) return;
        setOffer(data.offer);
        setDealLoading(true);
        try {
          const dealResponse = await api.get(`/deals/by-offer/${id}`);
          if (active) setDeal(dealResponse.data.deal);
        } catch {
          if (active) setDeal(null);
        } finally {
          if (active) setDealLoading(false);
        }
        const chainResponse = await api.get(`/offers/${id}/chain`);
        if (!active) return;
        setChain(chainResponse.data.chain || chainResponse.data.offers || []);
        if (data.offer?.listingId) {
          const listingResponse = await api.get(`/listings/${data.offer.listingId}`);
          if (active) setListing(listingResponse.data.listing);
        }
      } catch (error) {
        if (active) {
          showToast({
            type: 'error',
            title: 'Could not load offer',
            description: error.response?.data?.message || error.message,
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id]);

  const withdraw = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/offers/${id}/withdraw`);
      showToast({ type: 'success', title: 'Offer withdrawn' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not withdraw',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const acceptCounter = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/offers/${id}/accept-counter`);
      showToast({ type: 'success', title: 'Counter accepted' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not accept counter',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const rejectCounter = async () => {
    if (busy || !rejectReason.trim()) return;
    setBusy(true);
    try {
      await api.post(`/offers/${id}/reject-counter`, {
        reason: rejectReason.trim(),
      });
      setRejectOpen(false);
      setRejectReason('');
      showToast({ type: 'success', title: 'Counter rejected' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not reject counter',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pb-24 pt-28">
          <p className="text-sm text-neutral-500">Loading offer…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pb-24 pt-28">
          <p className="text-sm text-neutral-500">Offer not found.</p>
          <Link to="/offers" className="mt-4 inline-block text-sm font-medium underline">
            Back to offers
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const currency = offer.currency || 'USD';
  const rejectionReason = offer.rejectionReason || offer.buyerRejectionReason;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-3xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <Link
          to="/offers"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900"
        >
          Back to offers
        </Link>

        <article className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Offer
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                {listing?.title || 'Listing'}
              </h1>
              {(listing?.photos?.[0]?.cardUrl ||
                listing?.photos?.[0]?.url ||
                listing?.images?.[0]?.url) && (
                <img
                  src={
                    listing?.photos?.[0]?.cardUrl ||
                    listing?.photos?.[0]?.url ||
                    listing?.images?.[0]?.url
                  }
                  alt=""
                  className="mt-4 h-40 w-full rounded-xl object-cover"
                />
              )}
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                STATUS_CLASSES[offer.status] || 'bg-neutral-100 text-neutral-700'
              }`}
            >
              {offer.status}
            </span>
          </div>

          {listing && listing.stage !== 'active' && (
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">
              This listing is no longer available. The offer remains in your
              history.
            </div>
          )}

          {user?.accountStatus && user.accountStatus !== 'active' && (
            <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Your account is {user.accountStatus}. You cannot respond to offers.
            </div>
          )}

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-500">Offer amount</dt>
              <dd className="mt-1 text-lg font-semibold text-neutral-900">
                {formatMoney(offer.offerAmount, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Valid until</dt>
              <dd className="mt-1 text-sm text-neutral-900">
                {formatDate(offer.validityUntil)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Agent</dt>
              <dd className="mt-1 text-sm text-neutral-900">
                {listing?.agentName || 'Agent'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Submitted</dt>
              <dd
                className="mt-1 text-sm text-neutral-900"
                title={new Date(offer.createdAt).toLocaleString()}
              >
                {relativeTime(offer.createdAt)}
              </dd>
            </div>
          </dl>

          {offer.conditions && (
            <div className="mt-6">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-neutral-500">
                Conditions
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-neutral-700">
                {offer.conditions}
              </p>
            </div>
          )}

          {offer.status === 'countered' && (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-800">
                Counter offer
              </p>
              <p className="mt-2 font-serif text-2xl font-semibold text-neutral-900">
                {formatMoney(offer.offerAmount, currency)}
              </p>
              <p className="mt-1 text-sm text-neutral-600">
                The agent countered your offer.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={acceptCounter}
                  disabled={busy || user?.accountStatus !== 'active'}
                  className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                >
                  {busy ? 'Working…' : 'Accept counter'}
                </button>
                <button
                  type="button"
                  onClick={() => setRejectOpen(true)}
                  disabled={busy || user?.accountStatus !== 'active'}
                  className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                >
                  Reject counter
                </button>
              </div>
            </div>
          )}

          {offer.status === 'pending' && (
            <div className="mt-6">
              <button
                type="button"
                onClick={withdraw}
                disabled={busy || user?.accountStatus !== 'active'}
                className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Withdraw offer'}
              </button>
            </div>
          )}

          {offer.status === 'accepted' && (
            <div className="mt-6 rounded-2xl border border-green-200 bg-green-50 p-5">
              <p className="font-medium text-green-900">Offer accepted</p>
              <p className="mt-2 text-sm text-green-800">
                Deal completion steps are available.
              </p>
              <div className="mt-4">
                {dealLoading ? (
                  <p className="text-sm text-green-800">Preparing deal…</p>
                ) : deal ? (
                  <Link
                    to={`/deals/${deal._id}`}
                    className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
                  >
                    View deal
                  </Link>
                ) : (
                  <p className="text-sm text-green-800">Preparing deal…</p>
                )}
              </div>
            </div>
          )}

          {offer.status === 'rejected' && rejectionReason && (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-red-700">
                Rejection reason
              </p>
              <p className="mt-2 text-sm text-red-800">{rejectionReason}</p>
            </div>
          )}

          {(offer.status === 'expired' || offer.status === 'withdrawn') && (
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-sm text-neutral-600">
              This offer is {offer.status}.
            </div>
          )}
        </article>

        <section className="mt-8">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900">
            Offer history
          </h2>
          <ol className="mt-4 space-y-3">
            {chain.map((item) => (
              <li
                key={item._id}
                className="rounded-xl border border-neutral-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-neutral-900">
                    {formatMoney(item.offerAmount, item.currency || currency)}
                  </p>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                      STATUS_CLASSES[item.status] || 'bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {formatDate(item.createdAt)}
                </p>
                {item.conditions && (
                  <p className="mt-2 text-sm text-neutral-600">
                    {item.conditions}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      </main>

      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Reject counter
            </h2>
            <textarea
              value={rejectReason}
              onChange={(event) => setRejectReason(event.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Reason for rejecting the counter"
              className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={rejectCounter}
                disabled={busy || !rejectReason.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}