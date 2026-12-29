import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useOutletContext } from 'react-router';
import {
  ArrowLeft,
  Check,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';

const TABS = [
  { value: '', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'closed', label: 'Closed' },
];

const STATUS_STYLES = {
  new: 'bg-sky-50 text-sky-700',
  contacted: 'bg-amber-50 text-amber-700',
  closed: 'bg-stone-100 text-stone-600',
};

function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function AdminEnquiries() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [newCount, setNewCount] = useState(0);
  const [actingId, setActingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page };
      if (status) params.status = status;
      if (q.trim()) params.q = q.trim();
      const { data } = await api.get('/admin/enquiries', { params });
      setEnquiries(Array.isArray(data.enquiries) ? data.enquiries : []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setNewCount(data.newCount || 0);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load enquiries.',
      );
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    load();
  }, [user?.role, load]);

  if (user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const updateStatus = async (enquiry, nextStatus) => {
    setActingId(enquiry._id);
    try {
      await api.patch(`/admin/enquiries/${enquiry._id}`, {
        status: nextStatus,
      });
      showToast({
        type: 'success',
        title: nextStatus === 'contacted' ? 'Marked contacted' : 'Marked closed',
      });
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not update enquiry',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to update enquiry.',
      });
    } finally {
      setActingId('');
    }
  };

  const removeEnquiry = async (enquiry) => {

    setActingId(enquiry._id);
    try {
      await api.delete(`/admin/enquiries/${enquiry._id}`);
      showToast({ type: 'success', title: 'Enquiry deleted' });
      if (enquiries.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        load();
      }
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not delete enquiry',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to delete enquiry.',
      });
    } finally {
      setActingId('');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50">
      <main
        id="main-content"
        className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-24 pt-28 sm:px-8 lg:px-12"
      >
        <Link
          to="/admin"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Admin Panel
        </Link>

        <header className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-sky-100/70 blur-3xl"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 sm:size-14">
                <Mail size={24} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div>
                <p className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-neutral-600">
                  Admin workspace
                </p>
                <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-neutral-900 sm:text-4xl">
                  Enquiries
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-500">
                  Messages sent from the home page enquiry form.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {newCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-sky-600 px-3 py-1.5 text-xs font-medium text-white">
                  {newCount} new
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-neutral-700">
                {total} total
              </span>
            </div>
          </div>
        </header>

        <div className="mt-6 flex flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => {
                  setStatus(tab.value);
                  setPage(1);
                }}
                className={`inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors ${
                  status === tab.value
                    ? 'border-sky-600 bg-sky-600 text-white'
                    : 'border-stone-200 bg-white text-neutral-700 hover:border-sky-200 hover:bg-sky-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              />
              <input
                value={q}
                onChange={(event) => {
                  setQ(event.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, phone…"
                aria-label="Search enquiries"
                className="h-10 w-full rounded-full border border-stone-300 bg-white pl-9 pr-4 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
            </div>
            <button
              type="button"
              onClick={load}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-stone-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-stone-50"
            >
              <RefreshCw size={14} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        {loading ? (
          <ul className="mt-6 space-y-4" aria-busy="true" aria-label="Loading enquiries">
            {[0, 1, 2].map((item) => (
              <li
                key={item}
                className="flex gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="pv-shimmer size-12 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="pv-shimmer h-4 w-40 rounded" />
                  <div className="pv-shimmer h-3.5 w-56 rounded" />
                  <div className="pv-shimmer h-3.5 w-32 rounded" />
                </div>
              </li>
            ))}
          </ul>
        ) : enquiries.length === 0 ? (
          <div className="mt-6 rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
              <Mail size={20} aria-hidden="true" />
            </span>
            <p className="mt-3 font-serif text-xl font-semibold text-neutral-900">
              No enquiries yet
            </p>
            <p className="mt-1 text-sm text-neutral-500">
              {status || q.trim()
                ? 'No enquiries match this filter.'
                : 'Messages from the home page enquiry form will appear here.'}
            </p>
          </div>
        ) : (
          <ul className="mt-6 space-y-4">
            {enquiries.map((enquiry) => (
              <li
                key={enquiry._id}
                className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span
                      aria-hidden="true"
                      className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sm font-semibold text-sky-700"
                    >
                      {initials(enquiry.name) || '?'}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-serif text-lg font-semibold text-neutral-900">
                          {enquiry.name}
                        </h2>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            STATUS_STYLES[enquiry.status] || STATUS_STYLES.closed
                          }`}
                        >
                          {enquiry.status}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                        <a
                          href={`mailto:${enquiry.email}`}
                          className="inline-flex items-center gap-1.5 break-all text-neutral-700 transition-colors hover:text-sky-700"
                        >
                          <Mail size={14} aria-hidden="true" className="text-sky-600" />
                          {enquiry.email}
                        </a>
                        <a
                          href={`tel:${String(enquiry.phone).replace(/[^\d+]/g, '')}`}
                          className="inline-flex items-center gap-1.5 text-neutral-700 transition-colors hover:text-sky-700"
                        >
                          <Phone size={14} aria-hidden="true" className="text-sky-600" />
                          {enquiry.phone}
                        </a>
                      </div>
                      {enquiry.message && (
                        <p className="mt-3 whitespace-pre-wrap rounded-2xl bg-stone-50 px-4 py-3 text-sm leading-6 text-neutral-700">
                          {enquiry.message}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-neutral-500">
                        Sent {new Date(enquiry.createdAt).toLocaleString()}
                        {enquiry.source ? ` · source: ${enquiry.source}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    {enquiry.status !== 'contacted' && (
                      <button
                        type="button"
                        disabled={actingId === enquiry._id}
                        onClick={() => updateStatus(enquiry, 'contacted')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-sky-600 px-4 text-xs font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60"
                      >
                        <Check size={13} aria-hidden="true" />
                        Mark contacted
                      </button>
                    )}
                    {enquiry.status !== 'closed' && (
                      <button
                        type="button"
                        disabled={actingId === enquiry._id}
                        onClick={() => updateStatus(enquiry, 'closed')}
                        className="inline-flex h-9 items-center rounded-full border border-stone-300 bg-white px-4 text-xs font-medium text-neutral-800 transition-colors hover:bg-stone-50 disabled:opacity-60"
                      >
                        Mark closed
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actingId === enquiry._id}
                      onClick={() => removeEnquiry(enquiry)}
                      aria-label={`Delete enquiry from ${enquiry.name}`}
                      title="Delete enquiry"
                      className="inline-flex size-9 items-center justify-center rounded-full border border-stone-300 bg-white text-neutral-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="h-9 rounded-full border border-stone-300 bg-white px-4 text-xs font-medium text-neutral-800 hover:bg-stone-50 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-xs text-neutral-500">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="h-9 rounded-full border border-stone-300 bg-white px-4 text-xs font-medium text-neutral-800 hover:bg-stone-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
