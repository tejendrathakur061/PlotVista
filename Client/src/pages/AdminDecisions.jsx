import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext, useSearchParams } from 'react-router';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const PAGE_SIZE = 20;

export default function AdminDecisions() {
  const { user } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [decisions, setDecisions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const filters = {
    actor: searchParams.get('actor') || '',
    action: searchParams.get('action') || '',
    targetType: searchParams.get('targetType') || '',
    dateFrom: searchParams.get('dateFrom') || '',
    dateTo: searchParams.get('dateTo') || '',
    search: searchParams.get('search') || '',
  };

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value); else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
    setPage(1);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE };
      if (filters.actor) params.actor = filters.actor;
      if (filters.action) params.action = filters.action;
      if (filters.targetType) params.targetType = filters.targetType;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get('/admin/decisions', { params });
      setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
      setTotal(data.total || 0);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load decisions.');
    } finally {
      setLoading(false);
    }
  }, [page, filters.actor, filters.action, filters.targetType, filters.dateFrom, filters.dateTo, filters.search]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  useEffect(() => {
    setPage(Number(searchParams.get('page') || 1));
  }, [searchParams]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">Decision log</h1>
      <p className="mt-2 text-sm text-neutral-500">Admin decisions, newest first.</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input value={filters.search} onChange={(e) => updateFilter('search', e.target.value)} placeholder="Search target id/name" className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
        <input value={filters.actor} onChange={(e) => updateFilter('actor', e.target.value)} placeholder="Actor (name or id)" className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
        <input value={filters.action} onChange={(e) => updateFilter('action', e.target.value)} placeholder="Action" className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
        <input value={filters.targetType} onChange={(e) => updateFilter('targetType', e.target.value)} placeholder="Target type" className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
        <input type="date" value={filters.dateFrom} onChange={(e) => updateFilter('dateFrom', e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
        <input type="date" value={filters.dateTo} onChange={(e) => updateFilter('dateTo', e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm" />
      </div>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : decisions.length === 0 ? (
        <p className="mt-8 text-sm text-neutral-500">No decisions.</p>
      ) : (
        <ul className="mt-8 space-y-3">
          {decisions.map((decision) => (
            <li key={decision._id} className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <button type="button" onClick={() => setExpandedId(expandedId === decision._id ? '' : decision._id)} className="w-full text-left">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-neutral-500">{new Date(decision.createdAt).toLocaleString()}</p>
                    <p className="text-sm font-medium text-neutral-900">{decision.action} · {decision.targetType}</p>
                    <p className="text-xs text-neutral-500">Actor: {decision.actorId?.name || decision.actorId?._id || decision.actorId}</p>
                    <p className="text-xs text-neutral-500">Target: {String(decision.targetId)}</p>
                    {decision.note && <p className="text-xs text-neutral-600">Reason: {decision.note}</p>}
                  </div>
                  <span className="text-xs text-neutral-500">{expandedId === decision._id ? 'Hide' : 'Details'}</span>
                </div>
              </button>
              {expandedId === decision._id && (
                <pre className="mt-3 overflow-auto rounded-lg bg-neutral-50 p-3 text-xs">{JSON.stringify(decision, null, 2)}</pre>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex items-center gap-3">
        <button type="button" disabled={page <= 1} onClick={() => { const n = new URLSearchParams(searchParams); n.set('page', String(page - 1)); setSearchParams(n); setPage(page - 1); }} className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60">Prev</button>
        <span className="text-sm text-neutral-500">Page {page} of {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => { const n = new URLSearchParams(searchParams); n.set('page', String(page + 1)); setSearchParams(n); setPage(page + 1); }} className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60">Next</button>
      </div>
    </main>
  );
}