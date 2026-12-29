import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AdminReports() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('open');
  const [reasonFilter, setReasonFilter] = useState('');
  const [actingId, setActingId] = useState('');
  const [contextOpen, setContextOpen] = useState(false);
  const [contextData, setContextData] = useState(null);
  const [contextLoading, setContextLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { status: statusFilter };
      if (reasonFilter) params.reason = reasonFilter;
      const { data } = await api.get('/admin/reports', { params });
      setReports(Array.isArray(data.reports) ? data.reports : []);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load reports.',
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, reasonFilter]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  if (user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const openContext = async (report) => {
    if (report.targetType !== 'message') return;
    setContextLoading(true);
    setContextOpen(true);
    setContextData(null);
    try {
      const { data } = await api.get(
        `/inquiries/admin/message-context/${report.targetId}`,
      );
      setContextData(data);
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not load context',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load message context.',
      });
      setContextOpen(false);
    } finally {
      setContextLoading(false);
    }
  };

  const updateStatus = async (report, status) => {
    const note =
      status === 'dismissed'
        ? window.prompt('Dismissal note (optional):') || null
        : null;
    setActingId(report._id);
    try {
      await api.patch(`/admin/reports/${report._id}`, { status, note });
      showToast({
        type: 'success',
        title: status === 'reviewed' ? 'Marked reviewed' : 'Dismissed',
      });
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Could not update report',
        description:
          requestError.response?.data?.message ||
          requestError.message ||
          'Unable to update report.',
      });
    } finally {
      setActingId('');
    }
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">
        Reports
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        Review user-submitted reports.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
        >
          <option value="open">Open</option>
          <option value="reviewed">Reviewed</option>
          <option value="dismissed">Dismissed</option>
        </select>
        <select
          value={reasonFilter}
          onChange={(e) => setReasonFilter(e.target.value)}
          className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
        >
          <option value="">All reasons</option>
          <option value="spam">Spam</option>
          <option value="scam">Scam</option>
          <option value="offensive">Offensive</option>
          <option value="duplicate">Duplicate</option>
          <option value="other">Other</option>
        </select>
        <button
          type="button"
          onClick={load}
          className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <p className="mt-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : reports.length === 0 ? (
        <p className="mt-8 text-sm text-neutral-500">No reports.</p>
      ) : (
        <ul className="mt-8 space-y-4">
          {reports.map((report) => (
            <li
              key={report._id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">
                    {report.targetType} · {report.reason}
                  </p>
                  <p className="text-sm text-neutral-700">
                    Target: {String(report.targetId)}
                  </p>
                  {report.targetType === 'message' && (
                    <button
                      type="button"
                      onClick={() => openContext(report)}
                      className="text-xs font-medium text-neutral-600 underline"
                    >
                      View message context
                    </button>
                  )}
                  {report.details && (
                    <p className="text-sm text-neutral-600">{report.details}</p>
                  )}
                  <p className="text-xs text-neutral-500">
                    {new Date(report.createdAt).toLocaleString()} · status:{' '}
                    {report.status}
                  </p>
                </div>
                {report.status === 'open' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={actingId === report._id}
                      onClick={() => updateStatus(report, 'reviewed')}
                      className="h-9 rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      Mark reviewed
                    </button>
                    <button
                      type="button"
                      disabled={actingId === report._id}
                      onClick={() => updateStatus(report, 'dismissed')}
                      className="h-9 rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {contextOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-serif text-2xl font-semibold text-neutral-900">
                Message context
              </h2>
              <button
                type="button"
                onClick={() => setContextOpen(false)}
                className="rounded-full p-1 text-neutral-500 hover:bg-neutral-100"
              >
                ✕
              </button>
            </div>
            {contextLoading ? (
              <p className="mt-4 text-sm text-neutral-500">Loading…</p>
            ) : contextData ? (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-neutral-500">
                  Thread: {contextData.thread?._id} · Listing:{' '}
                  {contextData.thread?.listingId?.title}
                </p>
                <div className="max-h-80 space-y-2 overflow-y-auto">
                  {(contextData.messages || []).map((m) => (
                    <div
                      key={m._id}
                      className={`rounded-xl border px-3 py-2 text-sm ${
                        m._id === contextData.message?._id
                          ? 'border-red-300 bg-red-50'
                          : 'border-neutral-200'
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-neutral-800">
                        {m.body}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {new Date(m.createdAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}