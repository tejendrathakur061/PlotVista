import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import OfferDetailView, {
  OfferModal,
  formatMoney,
} from '@/components/offers/OfferDetailView';

export default function AgentOfferDetail() {
  const { id } = useParams();
  const { showToast } = useToast();
  const [offer, setOffer] = useState(null);
  const [listing, setListing] = useState(null);
  const [chain, setChain] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterAmount, setCounterAmount] = useState('');
  const [counterConditions, setCounterConditions] = useState('');
  const [counterValidity, setCounterValidity] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/offers/${id}`);
      setOffer(data.offer);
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

  const accept = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/offers/${id}/accept`);
      showToast({ type: 'success', title: 'Offer accepted' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not accept offer',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (busy || !rejectReason.trim()) return;
    setBusy(true);
    try {
      await api.post(`/offers/${id}/reject`, { reason: rejectReason.trim() });
      setRejectOpen(false);
      setRejectReason('');
      showToast({ type: 'success', title: 'Offer rejected' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not reject offer',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const openCounter = () => {
    const defaultValidity = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    setCounterAmount(String(offer?.offerAmount || ''));
    setCounterConditions(offer?.conditions || '');
    setCounterValidity(defaultValidity.toISOString().slice(0, 16));
    setCounterOpen(true);
  };

  const submitCounter = async () => {
    if (busy) return;
    const amount = Number(counterAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast({
        type: 'error',
        title: 'Invalid amount',
        description: 'Enter a counter amount greater than 0.',
      });
      return;
    }
    if (!counterValidity) {
      showToast({
        type: 'error',
        title: 'Validity required',
        description: 'Choose when the counter expires.',
      });
      return;
    }
    setBusy(true);
    try {
      await api.post(`/offers/${id}/counter`, {
        counterAmount: amount,
        conditions: counterConditions.trim() || undefined,
        validityUntil: new Date(counterValidity).toISOString(),
      });
      setCounterOpen(false);
      showToast({ type: 'success', title: 'Counter sent' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not send counter',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
        >
          <div className="mx-auto w-full max-w-6xl">
            <p className="text-sm text-neutral-500">Loading offer…</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
        >
          <div className="mx-auto w-full max-w-6xl">
            <p className="text-sm text-neutral-500">Offer not found.</p>
            <Link
              to="/agent/offers"
              className="mt-4 inline-block text-sm font-medium underline"
            >
              Back to offers
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const currency = offer.currency || 'USD';

  return (
    <>
      <OfferDetailView
        offer={offer}
        listing={listing}
        chain={chain}
        isBuyer={false}
        backTo="/agent/offers"
        backLabel="Back to offers"
        unavailableText={
          listing && listing.stage !== 'active'
            ? 'This listing is no longer available. The offer remains visible.'
            : null
        }
        statusPanel={
          <>
            {offer.status === 'pending' && (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-neutral-600">
                  Respond to this offer before it expires.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={accept}
                    disabled={busy}
                    className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    {busy ? 'Working…' : 'Accept'}
                  </button>
                  <button
                    type="button"
                    onClick={openCounter}
                    disabled={busy}
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Counter
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectOpen(true)}
                    disabled={busy}
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </section>
            )}

            {offer.status === 'countered' && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-amber-800">
                  Waiting for buyer response
                </p>
                <p className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                  {formatMoney(offer.offerAmount, currency)}
                </p>
                <p className="mt-1 text-sm text-amber-800">
                  This is your counter amount. You cannot send another counter
                  until the buyer responds.
                </p>
              </section>
            )}

            {offer.status === 'accepted' && (
              <section className="rounded-2xl border border-green-200 bg-green-50 p-6">
                <p className="font-serif text-xl font-semibold text-green-900">
                  Offer accepted
                </p>
                <p className="mt-1 text-sm text-green-800">
                  The deal can now move to completion.
                </p>
              </section>
            )}

            {offer.status === 'rejected' && (
              <section className="rounded-2xl border border-red-200 bg-red-50 p-6">
                <p className="font-serif text-xl font-semibold text-red-900">
                  Buyer rejected
                </p>
                {(offer.buyerRejectionReason || offer.rejectionReason) && (
                  <p className="mt-2 text-sm leading-6 text-red-800">
                    {offer.buyerRejectionReason || offer.rejectionReason}
                  </p>
                )}
              </section>
            )}

            {(offer.status === 'expired' || offer.status === 'withdrawn') && (
              <section className="rounded-2xl border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-600">
                This offer is {offer.status}.
              </section>
            )}
          </>
        }
      />

      {rejectOpen && (
        <OfferModal
          title="Reject offer"
          onClose={() => setRejectOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={reject}
                disabled={busy || !rejectReason.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Reject'}
              </button>
            </>
          }
        >
          <p className="mt-2 text-sm text-neutral-500">
            Tell the buyer why you are rejecting this offer.
          </p>
          <textarea
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="Reason for rejecting the offer"
            className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </OfferModal>
      )}

      {counterOpen && (
        <OfferModal
          title="Counter offer"
          onClose={() => setCounterOpen(false)}
          footer={
            <>
              <button
                type="button"
                onClick={() => setCounterOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitCounter}
                disabled={busy}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Send counter'}
              </button>
            </>
          }
        >
          <div className="mt-4 space-y-4">
            <div>
              <label
                className="text-sm font-medium text-neutral-700"
                htmlFor="counter-amount"
              >
                Counter amount
              </label>
              <input
                id="counter-amount"
                type="number"
                min="1"
                step="1"
                value={counterAmount}
                onChange={(event) => setCounterAmount(event.target.value)}
                className="mt-2 h-10 w-full rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </div>
            <div>
              <label
                className="text-sm font-medium text-neutral-700"
                htmlFor="counter-conditions"
              >
                Conditions (optional)
              </label>
              <textarea
                id="counter-conditions"
                value={counterConditions}
                onChange={(event) => setCounterConditions(event.target.value)}
                rows={3}
                maxLength={1000}
                className="mt-2 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </div>
            <div>
              <label
                className="text-sm font-medium text-neutral-700"
                htmlFor="counter-validity"
              >
                Valid until
              </label>
              <input
                id="counter-validity"
                type="datetime-local"
                value={counterValidity}
                onChange={(event) => setCounterValidity(event.target.value)}
                className="mt-2 h-10 w-full rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </div>
          </div>
        </OfferModal>
      )}
    </>
  );
}
