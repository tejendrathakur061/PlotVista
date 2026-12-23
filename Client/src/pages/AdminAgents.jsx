import { useCallback, useEffect, useState } from 'react';
import { Navigate, Link, useOutletContext } from 'react-router';
import { FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(value))
    : 'Unknown';

/**
 * Admin agent approvals (the Stage 2 decision screen). Listings are reviewed on
 * /admin/listings; this screen decides whether a seller may submit listings at
 * all. The server re-checks the decision at submit time.
 */
export default function AdminAgents() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [rejectingId, setRejectingId] = useState('');
  const [reason, setReason] = useState('');

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const { data } = await api.get('/users/admin/seller-verifications');
      if (!Array.isArray(data.items)) {
        throw new Error('The server returned an invalid approvals response.');
      }
      setItems(data.items);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load agent verifications.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (user && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const decide = async (item, decision, rejectionReason) => {
    setBusyId(item.id);
    try {
      await api.patch(`/users/admin/seller-verifications/${item.id}`, {
        decision,
        reason: rejectionReason,
      });
      showToast({
        type: 'success',
        title: decision === 'approve' ? 'Agent approved' : 'Agent rejected',
        description:
          decision === 'approve'
            ? `${item.agent.name} can now submit listings.`
            : `${item.agent.name} was sent back with a reason.`,
      });
      setRejectingId('');
      setReason('');
      await load({ silent: true });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Decision not saved',
        description:
          requestError.response?.data?.message ||
          'Unable to save this decision.',
      });
    } finally {
      setBusyId('');
    }
  };

  const pending = items.filter((item) => item.status === 'pending');
  const decided = items.filter((item) => item.status !== 'pending');

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">
              Admin
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
              Agent approvals
            </h1>
            <p className="mt-2 max-w-xl text-sm text-neutral-500">
              Approve a seller before they can submit listings. The server checks
              this decision again when a listing is submitted.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/admin/listings"
              className="text-sm font-medium text-neutral-700 underline-offset-4 hover:text-neutral-900 hover:underline"
            >
              Review listings
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => load()}
              className="h-9 gap-2 rounded-full border-neutral-300"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </Button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800"
          >
            {error}
            <Button
              type="button"
              variant="outline"
              onClick={() => load()}
              className="ml-3 h-8 rounded-full"
            >
              Try again
            </Button>
          </div>
        )}

        {loading ? (
          <p role="status" className="mt-10 text-sm text-neutral-500">
            Loading agent verifications…
          </p>
        ) : pending.length === 0 ? (
          <p className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-12 text-center text-sm text-neutral-500">
            No agents are waiting for approval.
          </p>
        ) : (
          <ul className="mt-8 space-y-4">
            {pending.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-neutral-900">
                      {item.agent.name}
                    </p>
                    <p className="text-sm text-neutral-500">
                      {item.agent.email || 'No email'}
                    </p>
                    <p className="mt-2 text-sm text-neutral-600">
                      {item.agencyName} · License {item.license}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Submitted {formatDate(item.submittedAt)}
                    </p>
                  </div>
                  <a
                    href={item.documentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-700 underline-offset-4 hover:text-neutral-900 hover:underline"
                  >
                    <FileText size={14} aria-hidden="true" />
                    View document
                  </a>
                </div>

                {rejectingId === item.id ? (
                  <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                    <label
                      htmlFor={`reason-${item.id}`}
                      className="text-sm font-medium text-neutral-700"
                    >
                      Reason for rejection
                    </label>
                    <textarea
                      id={`reason-${item.id}`}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      rows={2}
                      maxLength={500}
                      className="mt-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
                      placeholder="Tell the agent what to fix before resubmitting."
                    />
                    <div className="mt-3 flex gap-3">
                      <Button
                        type="button"
                        onClick={() => decide(item, 'reject', reason)}
                        disabled={busyId === item.id || !reason.trim()}
                        className="h-9 rounded-full bg-red-600 px-4 hover:bg-red-700"
                      >
                        Confirm rejection
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setRejectingId('');
                          setReason('');
                        }}
                        className="h-9 rounded-full"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Button
                      type="button"
                      onClick={() => decide(item, 'approve')}
                      disabled={busyId === item.id}
                      className="h-9 gap-2 rounded-full bg-sky-600 px-4 hover:bg-sky-700"
                    >
                      <ShieldCheck size={15} aria-hidden="true" />
                      {busyId === item.id ? 'Saving…' : 'Approve agent'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setRejectingId(item.id);
                        setReason('');
                      }}
                      className="h-9 rounded-full border-neutral-300"
                    >
                      Reject with reason
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {decided.length > 0 && (
          <section className="mt-12">
            <h2 className="font-serif text-xl font-semibold text-neutral-900">
              Past decisions
            </h2>
            <ul className="mt-4 divide-y divide-neutral-100 rounded-2xl border border-neutral-200">
              {decided.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                >
                  <span className="text-neutral-700">{item.agent.name}</span>
                  <span className="text-neutral-500">
                    {item.status === 'approved' ? 'Approved' : 'Rejected'}
                    {item.reviewedAt
                      ? ` · ${formatDate(item.reviewedAt)}`
                      : ''}
                  </span>
                  {item.rejectionReason && (
                    <span className="w-full text-xs text-neutral-500">
                      Reason: {item.rejectionReason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
