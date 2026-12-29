import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowUpRight, Clock, Lock, MapPin, Paperclip, UserRound } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { useCurrency } from '@/components/CurrencyProvider';
import { convert } from '@/lib/currency';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import { getPropertyCoverPhoto } from '@/lib/propertyPhotoDisplay';
import { formatListingPrice, listingModeLabel } from '@/lib/listingFormat';
import {
  OFFER_STATUS_META,
  OfferStatusPill,
} from '@/components/offers/OfferDetailView';
import {
  DealStatusPill,
  formatDate,
  formatMoney,
  relativeTime,
} from '@/components/deals/dealUi';

const MILESTONE_LABELS = {
  offer_accepted: 'Offer accepted',
  docs_uploaded: 'Documents uploaded',
  deposit_paid: 'Deposit paid',
  contract_signed: 'Contract signed',
  handover: 'Handover',
  completed: 'Completed',
  custom: 'Custom milestone',
};

const DOCUMENT_TYPES = [
  'kyc',
  'contract',
  'rental_agreement',
  'id_proof',
  'income_proof',
  'noc',
  'other',
];

const labelize = (value) =>
  value ? String(value).replaceAll('_', ' ') : '';

export default function DealDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { currency: displayCurrency } = useCurrency();
  const { showToast } = useToast();
  const [deal, setDeal] = useState(null);
  const [listing, setListing] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [missingDocuments, setMissingDocuments] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [chain, setChain] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [uploadType, setUploadType] = useState('id_proof');
  const [uploadFile, setUploadFile] = useState(null);
  const [milestoneType, setMilestoneType] = useState('deposit_paid');
  const [milestoneNotes, setMilestoneNotes] = useState('');
  const [milestoneAmount, setMilestoneAmount] = useState('');
  const [milestoneOccurredAt, setMilestoneOccurredAt] = useState('');
  const [milestoneReference, setMilestoneReference] = useState('');

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveResolution, setResolveResolution] = useState('return_to_progress');
  const [resolveNote, setResolveNote] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/deals/${id}`);
      setDeal(data.deal);
      setMissingDocuments(data.deal?.missingDocuments || []);

      const docsResponse = await api.get(`/deals/${id}/documents`);
      setDocuments(docsResponse.data.documents || []);
      setMissingDocuments(docsResponse.data.missingDocuments || []);

      const timelineResponse = await api.get(`/deals/${id}/timeline`);
      setTimeline(timelineResponse.data.milestones || []);

      if (data.deal?.listingId) {
        try {
          const listingResponse = await api.get(`/listings/${data.deal.listingId}`);
          setListing(listingResponse.data.listing);
        } catch {
          // ignore
        }
      }
      if (data.deal?.offerId) {
        try {
          const chainResponse = await api.get(`/offers/${data.deal.offerId}/chain`);
          setChain(chainResponse.data.chain || chainResponse.data.offers || []);
        } catch {
          // ignore
        }
      }
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not load deal',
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
        const { data } = await api.get(`/deals/${id}`);
        if (!active) return;
        setDeal(data.deal);
        const docsResponse = await api.get(`/deals/${id}/documents`);
        if (!active) return;
        setDocuments(docsResponse.data.documents || []);
        setMissingDocuments(docsResponse.data.missingDocuments || []);
        const timelineResponse = await api.get(`/deals/${id}/timeline`);
        if (!active) return;
        setTimeline(timelineResponse.data.milestones || []);
        if (data.deal?.listingId) {
          const listingResponse = await api.get(`/listings/${data.deal.listingId}`);
          if (active) setListing(listingResponse.data.listing);
        }
        if (data.deal?.offerId) {
          const chainResponse = await api.get(`/offers/${data.deal.offerId}/chain`);
          if (active) setChain(chainResponse.data.chain || chainResponse.data.offers || []);
        }
      } catch (error) {
        if (active) {
          showToast({
            type: 'error',
            title: 'Could not load deal',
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

  const isBuyer = !!deal && String(deal.buyerId) === String(user?._id);
  const isAgent = !!deal && String(deal.agentId) === String(user?._id);
  const isAdmin = user?.role === 'admin';
  const dealsPath =
    user?.role === 'admin'
      ? '/admin/deals'
      : user?.role === 'seller'
        ? '/agent/deals'
        : '/deals';

  const uploadDocument = async () => {
    if (busy || !uploadFile) return;
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('document', uploadFile);
      formData.append('type', uploadType);
      await api.post(`/deals/${id}/documents`, formData, {
        headers: { 'Content-Type': undefined },
      });
      showToast({ type: 'success', title: 'Document uploaded' });
      setUploadFile(null);
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not upload document',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const deleteDocument = async (docId) => {
    if (busy) return;
    setBusy(true);
    try {
      await api.delete(`/deals/${id}/documents/${docId}`);
      showToast({ type: 'success', title: 'Document deleted' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not delete document',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const recordMilestone = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const body = {
        type: milestoneType,
        notes: milestoneNotes.trim() || undefined,
      };
      if (milestoneOccurredAt) {
        body.occurredAt = new Date(milestoneOccurredAt).toISOString();
      }
      if (milestoneAmount) body.amount = Number(milestoneAmount);
      if (milestoneReference) body.reference = milestoneReference.trim();
      await api.post(`/deals/${id}/milestones`, body);
      showToast({ type: 'success', title: 'Milestone recorded' });
      setMilestoneNotes('');
      setMilestoneAmount('');
      setMilestoneReference('');
      setMilestoneOccurredAt('');
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not record milestone',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const cancelDeal = async () => {
    if (busy || !cancelReason.trim()) return;
    setBusy(true);
    try {
      await api.post(`/deals/${id}/transition`, {
        to: 'cancelled',
        reason: cancelReason.trim(),
      });
      setCancelOpen(false);
      setCancelReason('');
      showToast({ type: 'success', title: 'Deal cancelled' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not cancel deal',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const disputeDeal = async () => {
    if (busy || !disputeReason.trim()) return;
    setBusy(true);
    try {
      await api.post(`/deals/${id}/transition`, {
        to: 'disputed',
        reason: disputeReason.trim(),
      });
      setDisputeOpen(false);
      setDisputeReason('');
      showToast({ type: 'success', title: 'Deal disputed' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not dispute deal',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const confirmCompletion = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await api.post(`/deals/${id}/confirm-completion`);
      showToast({ type: 'success', title: 'Completion confirmed' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not confirm completion',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const resolveDispute = async () => {
    if (busy || !resolveNote.trim()) return;
    setBusy(true);
    try {
      await api.post(`/deals/${id}/resolve-dispute`, {
        resolution: resolveResolution,
        note: resolveNote.trim(),
      });
      setResolveOpen(false);
      setResolveNote('');
      showToast({ type: 'success', title: 'Dispute resolved' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not resolve dispute',
        description: error.response?.data?.message || error.message,
      });
    } finally {
      setBusy(false);
    }
  };

  const deleteMilestone = async (milestoneId) => {
    if (busy) return;
    setBusy(true);
    try {
      await api.delete(`/deals/${id}/milestones/${milestoneId}`);
      showToast({ type: 'success', title: 'Milestone deleted' });
      await load();
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not delete milestone',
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
            <p className="text-sm text-neutral-500">Loading deal…</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
        >
          <div className="mx-auto w-full max-w-6xl">
            <p className="text-sm text-neutral-500">Deal not found.</p>
            <Link to={dealsPath} className="mt-4 inline-block text-sm font-medium underline">
              Back to deals
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const currency = deal.currency || 'USD';
  const cover = getPropertyCoverPhoto(listing);
  const listingHref = `/listings/${listing?.id || listing?._id || deal.listingId}`;
  const askingPrice =
    listing && Number.isFinite(listing.price)
      ? formatListingPrice(listing.price, {
          mode: listing.listingMode,
          rentPeriod: listing.rentPeriod,
          fromCurrency: listing.currency || 'USD',
        })
      : null;
  const canUpload =
    (isBuyer || isAgent) && deal.status !== 'completed' && deal.status !== 'cancelled';
  const canRecord = (isBuyer || isAgent) && deal.status !== 'cancelled';
  const canDeleteDoc = (isBuyer || isAgent || isAdmin);
  const canDeleteMilestone = (isBuyer || isAgent || isAdmin);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <div className="mx-auto w-full max-w-6xl">
          <BackButton to={dealsPath} label="Back to deals" />

          <header className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Deal
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900 sm:text-4xl">
                {listing?.title || deal.listingTitle || 'Listing'}
              </h1>
              {listing?.address && (
                <p className="mt-2 flex items-start gap-1.5 text-sm text-neutral-500">
                  <MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
                  <span>{listing.address}</span>
                </p>
              )}
            </div>
            <DealStatusPill status={deal.status} />
          </header>

          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-6">
              {deal.latestDispute?.reason && (
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-red-700">
                    Dispute reason
                  </p>
                  <p className="mt-2 text-sm text-red-800">{deal.latestDispute.reason}</p>
                  {deal.latestDispute.resolutionNote && (
                    <p className="mt-2 text-sm text-red-800">
                      Resolution: {deal.latestDispute.resolutionNote}
                    </p>
                  )}
                </div>
              )}

              {deal.status === 'cancelled' && deal.latestDispute?.resolutionNote && (
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-sm text-neutral-600">
                  Cancelled: {deal.latestDispute.resolutionNote}
                </div>
              )}

              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                  Deal amount
                </p>
                <p className="mt-2 font-serif text-4xl font-semibold text-neutral-900">
                  {formatMoney(deal.dealAmount, currency)}
                </p>
                {currency !== displayCurrency && (
                  <p className="mt-1 text-sm text-neutral-500">
                    ≈ {formatMoney(convert(deal.dealAmount, currency, displayCurrency), displayCurrency)}
                  </p>
                )}

                <dl className="mt-6 grid gap-5 border-t border-neutral-100 pt-6 sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <UserRound size={13} aria-hidden="true" />
                      Buyer
                    </dt>
                    <dd className="mt-1 truncate text-sm font-medium text-neutral-900">
                      {deal.buyerName || 'Buyer'}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <UserRound size={13} aria-hidden="true" />
                      Agent
                    </dt>
                    <dd className="mt-1 truncate text-sm font-medium text-neutral-900">
                      {deal.agentName || 'Agent'}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs text-neutral-500">Mode</dt>
                    <dd className="mt-1 text-sm capitalize text-neutral-900">
                      {deal.listingMode}
                    </dd>
                  </div>
                  {deal.listingMode === 'rent' && deal.rentStartDate && (
                    <div className="min-w-0">
                      <dt className="flex items-center gap-1.5 text-xs text-neutral-500">
                        <Clock size={13} aria-hidden="true" />
                        Rent start
                      </dt>
                      <dd className="mt-1 text-sm text-neutral-900">
                        {formatDate(deal.rentStartDate)}
                      </dd>
                    </div>
                  )}
                  {deal.listingMode === 'rent' && deal.rentEndDate && (
                    <div className="min-w-0">
                      <dt className="text-xs text-neutral-500">Rent end</dt>
                      <dd className="mt-1 text-sm text-neutral-900">
                        {formatDate(deal.rentEndDate)}
                      </dd>
                    </div>
                  )}
                  {deal.listingMode === 'sale' && deal.handoverDate && (
                    <div className="min-w-0">
                      <dt className="text-xs text-neutral-500">Handover</dt>
                      <dd className="mt-1 text-sm text-neutral-900">
                        {formatDate(deal.handoverDate)}
                      </dd>
                    </div>
                  )}
                  <div className="min-w-0">
                    <dt className="text-xs text-neutral-500">Updated</dt>
                    <dd
                      className="mt-1 text-sm text-neutral-900"
                      title={new Date(deal.updatedAt).toLocaleString()}
                    >
                      {relativeTime(deal.updatedAt) || '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Actions */}
              {((isBuyer || isAgent) &&
                (deal.status === 'documents_pending' || deal.status === 'in_progress')) ||
              (isAdmin && deal.status === 'disputed') ? (
                <div className="flex flex-wrap gap-3">
                  {(isBuyer || isAgent) && deal.status === 'documents_pending' && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      disabled={busy}
                      className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      Cancel deal
                    </button>
                  )}
                  {(isBuyer || isAgent) && deal.status === 'in_progress' && (
                    <>
                      <button
                        type="button"
                        onClick={confirmCompletion}
                        disabled={busy}
                        className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                      >
                        {busy ? 'Working…' : 'Confirm completion'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisputeOpen(true)}
                        disabled={busy}
                        className="inline-flex h-10 items-center rounded-full border border-red-300 px-5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                      >
                        Dispute
                      </button>
                      <button
                        type="button"
                        onClick={() => setCancelOpen(true)}
                        disabled={busy}
                        className="inline-flex h-10 items-center rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {isAdmin && deal.status === 'disputed' && (
                    <button
                      type="button"
                      onClick={() => setResolveOpen(true)}
                      disabled={busy}
                      className="inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      Resolve dispute
                    </button>
                  )}
                </div>
              ) : null}

              {/* Documents */}
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                    Documents
                  </h2>
                  {documents.length > 0 && (
                    <span className="text-sm text-neutral-500">
                      {documents.length} {documents.length === 1 ? 'file' : 'files'}
                    </span>
                  )}
                </div>

                {missingDocuments.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    Missing required documents: {missingDocuments.join(', ')}
                  </div>
                )}

                <ul className="mt-4 space-y-3">
                  {documents.map((doc) => (
                    <li
                      key={doc._id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                          {labelize(doc.type)}
                        </p>
                        <p className="mt-1 break-words text-sm font-medium text-neutral-900">
                          {doc.filename}
                        </p>
                        <p className="mt-1 text-xs text-neutral-500">
                          {labelize(doc.uploaderRole)} · {formatDate(doc.uploadedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                        >
                          Download
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                        {canDeleteDoc && String(doc.uploadedBy) === String(user?._id) && (
                          <button
                            type="button"
                            onClick={() => deleteDocument(doc._id)}
                            disabled={busy}
                            className="text-sm text-red-600 hover:underline disabled:opacity-50"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </li>
                  ))}
                  {documents.length === 0 && (
                    <li className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">
                      No documents uploaded yet.
                    </li>
                  )}
                </ul>

                {canUpload && (
                  <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
                    <h3 className="text-sm font-medium text-neutral-900">Upload document</h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <select
                        value={uploadType}
                        onChange={(e) => setUploadType(e.target.value)}
                        aria-label="Document type"
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
                      >
                        {DOCUMENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {labelize(t)}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-700 transition-colors hover:bg-neutral-50 focus-within:ring-2 focus-within:ring-neutral-900">
                        <Paperclip size={16} aria-hidden="true" className="shrink-0" />
                        <span className="truncate">
                          {uploadFile ? uploadFile.name : 'Choose file'}
                        </span>
                        <input
                          type="file"
                          accept="application/pdf,image/jpeg,image/png,image/webp"
                          onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={uploadDocument}
                      disabled={busy || !uploadFile}
                      className="mt-3 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      {busy ? 'Uploading…' : 'Upload'}
                    </button>
                  </div>
                )}
              </section>

              {/* Timeline */}
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                    Timeline
                  </h2>
                  {timeline.length > 0 && (
                    <span className="text-sm text-neutral-500">
                      {timeline.length}{' '}
                      {timeline.length === 1 ? 'milestone' : 'milestones'}
                    </span>
                  )}
                </div>

                {timeline.length === 0 ? (
                  <p className="mt-4 text-sm text-neutral-500">No milestones yet.</p>
                ) : (
                  <ol className="relative mt-6 space-y-4 border-l border-neutral-200 pl-6">
                    {timeline.map((m) => (
                      <li key={m._id} className="relative">
                        <span
                          className={`absolute -left-[31px] top-5 size-2.5 rounded-full ring-4 ring-white ${
                            m.autoRecorded ? 'bg-neutral-400' : 'bg-sky-500'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="rounded-xl border border-neutral-200 bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <p className="inline-flex items-center gap-2 text-sm font-medium text-neutral-900">
                              {MILESTONE_LABELS[m.type] || m.label || m.type}
                              {m.autoRecorded && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
                                  <Lock size={11} aria-hidden="true" />
                                  Auto
                                </span>
                              )}
                            </p>
                            <span className="text-xs text-neutral-500">
                              {formatDate(m.occurredAt)}
                            </span>
                          </div>
                          {m.notes && (
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-neutral-600">
                              {m.notes}
                            </p>
                          )}
                          {m.amount != null && (
                            <p className="mt-1 text-xs text-neutral-500">
                              Amount: {formatMoney(m.amount, currency)}
                              {m.reference ? ` · Ref: ${m.reference}` : ''}
                            </p>
                          )}
                          {m.amount == null && m.reference && (
                            <p className="mt-1 text-xs text-neutral-500">Ref: {m.reference}</p>
                          )}
                          {canDeleteMilestone && !m.autoRecorded && (
                            <button
                              type="button"
                              onClick={() => deleteMilestone(m._id)}
                              disabled={busy}
                              className="mt-2 text-sm text-red-600 hover:underline disabled:opacity-50"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                {canRecord && (
                  <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
                    <h3 className="text-sm font-medium text-neutral-900">
                      Record milestone
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <select
                        value={milestoneType}
                        onChange={(e) => setMilestoneType(e.target.value)}
                        aria-label="Milestone type"
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
                      >
                        <option value="deposit_paid">Deposit paid</option>
                        <option value="contract_signed">Contract signed</option>
                        <option value="handover">Handover</option>
                        <option value="custom">Custom</option>
                      </select>
                      <input
                        type="datetime-local"
                        aria-label="Milestone date"
                        value={milestoneOccurredAt}
                        onChange={(e) => setMilestoneOccurredAt(e.target.value)}
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
                      />
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Amount (optional)"
                        value={milestoneAmount}
                        onChange={(e) => setMilestoneAmount(e.target.value)}
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
                      />
                      <input
                        type="text"
                        placeholder="Reference (optional)"
                        value={milestoneReference}
                        onChange={(e) => setMilestoneReference(e.target.value)}
                        className="h-10 rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
                      />
                    </div>
                    <textarea
                      value={milestoneNotes}
                      onChange={(e) => setMilestoneNotes(e.target.value)}
                      rows={3}
                      placeholder="Notes (optional)"
                      className="mt-3 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={recordMilestone}
                      disabled={busy}
                      className="mt-3 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      {busy ? 'Saving…' : 'Record milestone'}
                    </button>
                  </div>
                )}
              </section>

              {/* Offer chain */}
              <section className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
                <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                  Offer chain
                </h2>
                {chain.length === 0 && (
                  <p className="mt-4 text-sm text-neutral-500">No offer chain available.</p>
                )}
                {chain.length > 0 && (
                  <ol className="relative mt-6 space-y-4 border-l border-neutral-200 pl-6">
                    {chain.map((item) => (
                      <li key={item._id} className="relative">
                        <span
                          className={`absolute -left-[31px] top-5 size-2.5 rounded-full ring-4 ring-white ${
                            OFFER_STATUS_META[item.status]?.dot || 'bg-neutral-400'
                          }`}
                          aria-hidden="true"
                        />
                        <div className="rounded-xl border border-neutral-200 bg-white p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                                {item.parentOfferId ? 'Counter offer' : 'Original offer'}
                              </p>
                              <p className="mt-1 font-serif text-xl font-semibold text-neutral-900">
                                {formatMoney(item.offerAmount, item.currency || currency)}
                              </p>
                            </div>
                            <OfferStatusPill status={item.status} />
                          </div>
                          <p className="mt-2 text-xs text-neutral-500">
                            {formatDate(item.createdAt)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                {deal.offerId && (
                  <Link
                    to={`/offers/${deal.offerId}`}
                    className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 transition-colors hover:decoration-neutral-900"
                  >
                    View offer detail
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </section>
            </div>

            <aside className="order-first min-w-0 self-start space-y-6 lg:order-none lg:sticky lg:top-24">
              <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
                {cover?.url ? (
                  <Link to={listingHref} className="block">
                    <img
                      src={cover.url}
                      alt=""
                      className="h-44 w-full object-cover"
                    />
                  </Link>
                ) : (
                  <div className="grid h-44 w-full place-items-center bg-neutral-100 text-sm text-neutral-400">
                    No photo
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                      {listing ? listingModeLabel(listing.listingMode) : 'Listing'}
                    </p>
                    {askingPrice && (
                      <p className="text-sm font-semibold text-neutral-900">
                        {askingPrice}
                      </p>
                    )}
                  </div>
                  <h2 className="mt-2 font-serif text-lg font-semibold text-neutral-900">
                    {listing?.title || deal.listingTitle || 'Listing'}
                  </h2>
                  {listing?.address && (
                    <p className="mt-1 text-xs text-neutral-500">{listing.address}</p>
                  )}
                  {listing && (
                    <Link
                      to={listingHref}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 transition-colors hover:decoration-neutral-900"
                    >
                      View listing
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </section>
            </aside>
          </div>
        </div>
      </main>

      {/* Cancel modal */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Cancel deal"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Cancel deal
            </h2>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Reason for cancelling"
              className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={cancelDeal}
                disabled={busy || !cancelReason.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Cancel deal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute modal */}
      {disputeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Dispute deal"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Dispute deal
            </h2>
            <textarea
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Reason for disputing"
              className="mt-4 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDisputeOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={disputeDeal}
                disabled={busy || !disputeReason.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Dispute'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Resolve modal (admin) */}
      {resolveOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Resolve dispute"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Resolve dispute
            </h2>
            <div className="mt-4 space-y-4">
              <select
                value={resolveResolution}
                onChange={(e) => setResolveResolution(e.target.value)}
                aria-label="Resolution"
                className="h-10 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-900"
              >
                <option value="return_to_progress">Return to progress</option>
                <option value="cancel">Cancel deal</option>
              </select>
              <textarea
                value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                rows={4}
                maxLength={1000}
                placeholder="Resolution note"
                className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900"
              />
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setResolveOpen(false)}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={resolveDispute}
                disabled={busy || !resolveNote.trim()}
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Resolve'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
