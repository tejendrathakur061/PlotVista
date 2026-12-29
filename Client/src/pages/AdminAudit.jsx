import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext, useSearchParams } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const PAGE_SIZE = 20;

const ACTION_LABELS = {
  ban: 'Ban',
  suspend: 'Suspend',
  reactivate: 'Reactivate',
  report_reviewed: 'Report reviewed',
  report_dismissed: 'Report dismissed',
  review_flagged: 'Review flagged',
  review_removed: 'Review removed',
  duplicate_merged: 'Duplicate merged',
  duplicate_dismissed: 'Duplicate dismissed',
  resolve_dispute: 'Dispute resolved',
  deal_dispute_resolved: 'Dispute resolved',
  audit_exported: 'Audit exported',
};

export default function AdminAudit() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState('');
  const [exporting, setExporting] = useState(false);

  const [actions, setActions] = useState([]);
  const [targetTypes, setTargetTypes] = useState([]);
  const [actors, setActors] = useState([]);

  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const pageSize = Math.min(
    100,
    Math.max(1, Number(searchParams.get('pageSize') || PAGE_SIZE)),
  );
  const filters = {
    action: searchParams.get('action') || '',
    targetType: searchParams.get('targetType') || '',
    dateFrom: searchParams.get('dateFrom') || '',
    dateTo: searchParams.get('dateTo') || '',
    search: searchParams.get('search') || '',
    actor: searchParams.get('actor') || '',
    sort: searchParams.get('sort') || 'newest',
  };

  const updateFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set('page', '1');
    setSearchParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams();
    next.set('page', '1');
    next.set('pageSize', String(pageSize));
    setSearchParams(next);
  };

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const params = { page, pageSize, sort: filters.sort };
      if (filters.action) params.action = filters.action;
      if (filters.targetType) params.targetType = filters.targetType;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;
      if (filters.search) params.search = filters.search;
      if (filters.actor) params.actorId = filters.actor;

      const { data } = await api.get('/admin/audit', { params });
      setItems(Array.isArray(data.items) ? data.items : []);
      setTotal(Number(data.total || 0));
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load audit trail.',
      );
    } finally {
      setLoading(false);
    }
  }, [user?.role, page, pageSize, filters.action, filters.targetType, filters.dateFrom, filters.dateTo, filters.search, filters.actor, filters.sort]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    let active = true;
    const loadOptions = async () => {
      try {
        const [{ data: auditData }, { data: usersData }] = await Promise.all([
          api.get('/admin/audit', { params: { page: 1, pageSize: 100 } }),
          api.get('/admin/users', { params: { page: 1, pageSize: 100 } }),
        ]);
        if (!active) return;
        const auditItems = Array.isArray(auditData.items) ? auditData.items : [];
        setActions([...new Set(auditItems.map((item) => item.action).filter(Boolean))]);
        setTargetTypes([
          ...new Set(auditItems.map((item) => item.targetType).filter(Boolean)),
        ]);
        setActors(Array.isArray(usersData.users) ? usersData.users : []);
      } catch {
        // Option lists are best-effort; the table still works.
      }
    };
    loadOptions();
    return () => {
      active = false;
    };
  }, [user?.role]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filters.action) params.set('action', filters.action);
      if (filters.targetType) params.set('targetType', filters.targetType);
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
      if (filters.dateTo) params.set('dateTo', filters.dateTo);
      if (filters.search) params.set('search', filters.search);
      if (filters.actor) params.set('actorId', filters.actor);

      const response = await api.get('/admin/audit/export', {
        params: Object.fromEntries(params.entries()),
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `audit-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Export failed',
        description:
          requestError.response?.data?.message || requestError.message || 'Unable to export audit trail.',
      });
    } finally {
      setExporting(false);
    }
  };

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const toggleSort = () => {
    updateFilter('sort', filters.sort === 'oldest' ? 'newest' : 'oldest');
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Audit trail
          </h1>
          <p className="mt-2 text-sm text-neutral-500">
            Admin decisions and platform events, newest first.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white disabled:opacity-60"
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </div>

      <section className="sticky top-16 z-20 mt-6 rounded-2xl border border-neutral-200 bg-white/90 p-4 shadow-sm backdrop-blur">
        <div className="grid gap-3 md:grid-cols-6">
          <select
            value={filters.action}
            onChange={(e) => updateFilter('action', e.target.value)}
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
          >
            <option value="">All actions</option>
            {actions.map((action) => (
              <option key={action} value={action}>
                {ACTION_LABELS[action] || action}
              </option>
            ))}
          </select>

          <select
            value={filters.targetType}
            onChange={(e) => updateFilter('targetType', e.target.value)}
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
          >
            <option value="">All targets</option>
            {targetTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            value={filters.actor}
            onChange={(e) => updateFilter('actor', e.target.value)}
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
          >
            <option value="">All actors</option>
            {actors.map((actor) => (
              <option key={actor._id} value={actor._id}>
                {actor.name || actor.email || actor._id}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => updateFilter('dateFrom', e.target.value)}
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
            aria-label="Date from"
          />

          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => updateFilter('dateTo', e.target.value)}
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
            aria-label="Date to"
          />

          <input
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Search reason, target, actor"
            className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm"
          />
        </div>
      </section>

      {error && (
        <p className="mt-4 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : items.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center">
          <p className="text-sm text-neutral-600">
            No audit events match your filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 h-9 rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-800"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-neutral-200 text-sm">
              <thead className="bg-neutral-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-neutral-600">
                    <button type="button" onClick={toggleSort} className="hover:text-neutral-900">
                      When {filters.sort === 'oldest' ? '↑' : '↓'}
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left font-medium text-neutral-600">Who</th>
                  <th className="px-4 py-3 text-left font-medium text-neutral-600">Action</th>
                  <th className="px-4 py-3 text-left font-medium text-neutral-600">Target</th>
                  <th className="px-4 py-3 text-left font-medium text-neutral-600">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {items.map((item, index) => (
                  <tr
                    key={item.id}
                    className={index % 2 === 0 ? 'bg-white' : 'bg-neutral-50/60'}
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-neutral-600">
                      {new Date(item.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-neutral-800">
                      {item.actorName || item.actorId || '—'}
                    </td>
                    <td className="px-4 py-3 text-neutral-800">
                      {ACTION_LABELS[item.action] || item.action}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {item.targetType}
                      {item.targetLabel ? ` · ${item.targetLabel}` : ''}
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === item.id ? '' : item.id)
                        }
                        className="block w-full truncate text-left text-neutral-600 hover:text-neutral-900"
                        title={item.reason || ''}
                      >
                        {item.reason || '—'}
                      </button>
                      {expandedId === item.id && (
                        <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-neutral-900 p-3 text-xs text-neutral-100">
                          {JSON.stringify(item.metadata || null, null, 2)}
                        </pre>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-neutral-500">
              Page {page} of {totalPages} · {total} events
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('page', String(page - 1));
                  setSearchParams(next);
                }}
                className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set('page', String(page + 1));
                  setSearchParams(next);
                }}
                className="h-9 rounded-full border border-neutral-300 px-4 text-xs disabled:opacity-60"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
