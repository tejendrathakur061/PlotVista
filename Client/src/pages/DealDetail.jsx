import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAuth } from '@/components/AuthProvider';
import { useCurrency } from '@/components/CurrencyProvider';
import { convert } from '@/lib/currency';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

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
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 pt-28">
          <p className="text-sm text-neutral-500">Loading deal…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (!deal) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 pt-28">
          <p className="text-sm text-neutral-500">Deal not found.</p>
          <Link to={dealsPath} className="mt-4 inline-block text-sm font-medium underline">
            Back to deals
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const currency = deal.currency || 'USD';

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <Link
          to={dealsPath}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900"
        >
          Back to deals
        </Link>

        <article className="mt-6 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
                Deal
              </p>
              <h1 className="mt-2 font-serif text-3xl font-semibold text-neutral-900">
                {listing?.title || 'Listing'}
              </h1>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                STATUS_CLASSES[deal.status] || 'bg-neutral-100 text-neutral-700'
              }`}
            >
              {deal.status?.replaceAll('_', ' ')}
            </span>
          </div>

          <dl className="mt-6 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-500">Buyer</dt>
              <dd className="mt-1 text-sm font-medium text-neutral-900">
                {deal.buyerName || 'Buyer'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Agent</dt>
              <dd className="mt-1 text-sm font-medium text-neutral-900">
                {deal.agentName || 'Agent'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Deal amount</dt>
              <dd className="mt-1 text-lg font-semibold text-neutral-900">
                {formatMoney(deal.dealAmount, currency)}
                {currency !== displayCurrency && (
                  <span className="ml-1 text-xs text-neutral-500">
                    (~{formatMoney(convert(deal.dealAmount, currency, displayCurrency), displayCurrency)})
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Mode</dt>
              <dd className="mt-1 text-sm text-neutral-900 capitalize">
                {deal.listingMode}
              </dd>
            </div>
            {deal.listingMode === 'rent' && deal.rentStartDate && (
              <div>
                <dt className="text-xs text-neutral-500">Rent start</dt>
                <dd className="mt-1 text-sm text-neutral-900">
                  {formatDate(deal.rentStartDate)}
                </dd>
              </div>
            )}
            {deal.listingMode === 'rent' && deal.rentEndDate && (
              <div>
                <dt className="text-xs text-neutral-500">Rent end</dt>
                <dd className="mt-1 text-sm text-neutral-900">
                  {formatDate(deal.rentEndDate)}
                </dd>
              </div>
            )}
            {deal.listingMode === 'sale' && deal.handoverDate && (
              <div>
                <dt className="text-xs text-neutral-500">Handover</dt>
                <dd className="mt-1 text-sm text-neutral-900">
                  {formatDate(deal.handoverDate)}
                </dd>
              </div>
            )}
          </dl>

          {deal.latestDispute?.reason && (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5">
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
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-sm text-neutral-600">
              Cancelled: {deal.latestDispute.resolutionNote}
            </div>
          )}

          {/* Actions */}
          <div className="mt-6 flex flex-wrap gap-3">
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
        </article>

        {/* Documents */}
        <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900">
            Documents
          </h2>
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
                  <p className="break-words text-sm font-medium text-neutral-900">
                    {doc.type} — {doc.filename}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {doc.uploaderRole} · {formatDate(doc.uploadedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm font-medium text-neutral-900 underline"
                  >
                    Download
                  </a>
                  {(isBuyer || isAgent || isAdmin) &&
                    String(doc.uploadedBy) === String(user?._id) && (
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
              <li className="text-sm text-neutral-500">No documents uploaded yet.</li>
            )}
          </ul>

          {(isBuyer || isAgent) && deal.status !== 'completed' && deal.status !== 'cancelled' && (
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
              <h3 className="text-sm font-medium text-neutral-900">Upload document</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select
                  value={uploadType}
                  onChange={(e) => setUploadType(e.target.value)}
                  className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
                >
                  {DOCUMENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="h-10 text-sm text-neutral-700"
                />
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
        <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900">
            Timeline
          </h2>
          <ol className="mt-4 space-y-3">
            {timeline.map((m) => (
              <li
                key={m._id}
                className="rounded-xl border border-neutral-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-neutral-900">
                    {m.autoRecorded ? '🔒 ' : ''}
                    {MILESTONE_LABELS[m.type] || m.label || m.type}
                  </p>
                  <span className="text-xs text-neutral-500">
                    {formatDate(m.occurredAt)}
                  </span>
                </div>
                {m.notes && (
                  <p className="mt-2 text-sm text-neutral-600">{m.notes}</p>
                )}
                {m.amount != null && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Amount: {formatMoney(m.amount, currency)}
                    {m.reference ? ` · Ref: ${m.reference}` : ''}
                  </p>
                )}
                {(isBuyer || isAgent || isAdmin) && !m.autoRecorded && (
                  <button
                    type="button"
                    onClick={() => deleteMilestone(m._id)}
                    disabled={busy}
                    className="mt-2 text-sm text-red-600 hover:underline disabled:opacity-50"
                  >
                    Delete
                  </button>
                )}
              </li>
            ))}
            {timeline.length === 0 && (
              <li className="text-sm text-neutral-500">No milestones yet.</li>
            )}
          </ol>

          {(isBuyer || isAgent) && deal.status !== 'cancelled' && (
            <div className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-5">
              <h3 className="text-sm font-medium text-neutral-900">
                Record milestone
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <select
                  value={milestoneType}
                  onChange={(e) => setMilestoneType(e.target.value)}
                  className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
                >
                  <option value="deposit_paid">Deposit paid</option>
                  <option value="contract_signed">Contract signed</option>
                  <option value="handover">Handover</option>
                  <option value="custom">Custom</option>
                </select>
                <input
                  type="datetime-local"
                  value={milestoneOccurredAt}
                  onChange={(e) => setMilestoneOccurredAt(e.target.value)}
                  className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Amount (optional)"
                  value={milestoneAmount}
                  onChange={(e) => setMilestoneAmount(e.target.value)}
                  className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
                />
                <input
                  type="text"
                  placeholder="Reference (optional)"
                  value={milestoneReference}
                  onChange={(e) => setMilestoneReference(e.target.value)}
                  className="h-10 rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
                />
              </div>
              <textarea
                value={milestoneNotes}
                onChange={(e) => setMilestoneNotes(e.target.value)}
                rows={3}
                placeholder="Notes (optional)"
                className="mt-3 w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm text-neutral-900"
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

        {/* Chain / History */}
        <section className="mt-8 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <h2 className="font-serif text-2xl font-semibold text-neutral-900">
            Offer chain
          </h2>
          {chain.length === 0 && (
            <p className="mt-4 text-sm text-neutral-500">No offer chain available.</p>
          )}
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
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium capitalize text-neutral-700">
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-neutral-500">
                  {formatDate(item.createdAt)}
                </p>
              </li>
            ))}
          </ol>
          {deal.offerId && (
            <Link
              to={`/offers/${deal.offerId}`}
              className="mt-4 inline-block text-sm font-medium underline"
            >
              View offer detail
            </Link>
          )}
        </section>
      </main>

      {/* Cancel modal */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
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
            <div className="mt-4 flex justify-end gap-3">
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
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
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
            <div className="mt-4 flex justify-end gap-3">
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
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              Resolve dispute
            </h2>
            <div className="mt-4 space-y-4">
              <select
                value={resolveResolution}
                onChange={(e) => setResolveResolution(e.target.value)}
                className="h-10 w-full rounded-xl border border-neutral-300 px-3 text-sm text-neutral-900"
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
            <div className="mt-4 flex justify-end gap-3">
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
