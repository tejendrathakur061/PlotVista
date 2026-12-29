import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import OfferDetailView, {
  OfferModal,
  formatMoney,
} from '@/components/offers/OfferDetailView';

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
              to="/offers"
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
  const rejectionReason = offer.rejectionReason || offer.buyerRejectionReason;
  const canRespond = user?.accountStatus === 'active';

  return (
    <>
      <OfferDetailView
        offer={offer}
        listing={listing}
        chain={chain}
        isBuyer
        backTo="/offers"
        backLabel="Back to offers"
        unavailableText={
          listing && listing.stage !== 'active'
            ? 'This listing is no longer available. The offer remains in your history.'
            : null
        }
        accountWarning={
          user?.accountStatus && user.accountStatus !== 'active' ? (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Your account is {user.accountStatus}. You cannot respond to offers.
            </div>
          ) : null
        }
        statusPanel={
          <>
            {offer.status === 'countered' && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-amber-800">
                  Counter offer
                </p>
                <p className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                  {formatMoney(offer.offerAmount, currency)}
                </p>
                <p className="mt-1 text-sm text-amber-800">
                  The agent countered your offer. Accept it, or reject it with a
                  reason.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={acceptCounter}
                    disabled={busy || !canRespond}
                    className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                  >
                    {busy ? 'Working…' : 'Accept counter'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectOpen(true)}
                    disabled={busy || !canRespond}
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Reject counter
                  </button>
                </div>
              </section>
            )}

            {offer.status === 'pending' && (
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
                <p className="text-sm text-neutral-600">
                  Your offer is waiting for the agent to respond. You can
                  withdraw it until then.
                </p>
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={withdraw}
                    disabled={busy || !canRespond}
                    className="inline-flex h-10 items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                  >
                    {busy ? 'Working…' : 'Withdraw offer'}
                  </button>
                </div>
              </section>
            )}

            {offer.status === 'accepted' && (
              <section className="rounded-2xl border border-green-200 bg-green-50 p-6">
                <p className="font-serif text-xl font-semibold text-green-900">
                  Offer accepted
                </p>
                <p className="mt-1 text-sm text-green-800">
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
              </section>
            )}

            {offer.status === 'rejected' && rejectionReason && (
              <section className="rounded-2xl border border-red-200 bg-red-50 p-6">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-red-700">
                  Rejection reason
                </p>
                <p className="mt-2 text-sm leading-6 text-red-800">
                  {rejectionReason}
                </p>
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
          title="Reject counter"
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
                onClick={rejectCounter}
                disabled={busy || !rejectReason.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Reject'}
              </button>
            </>
          }
        >
          <p className="mt-2 text-sm text-neutral-500">
            Tell the agent why you are rejecting this counter.
          </p>
          <textarea
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            rows={4}
            maxLength={1000}
            placeholder="Reason for rejecting the counter"
            className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </OfferModal>
      )}
    </>
  );
}
