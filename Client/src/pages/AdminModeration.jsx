import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext, useSearchParams } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const TABS = ['queue', 'duplicates', 'decisions'];

export default function AdminModeration() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'queue';

  const setTab = (next) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params);
  };

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">Moderation console</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`h-9 rounded-full px-4 text-xs font-medium ${tab === t ? 'bg-sky-600 text-white' : 'border border-neutral-300 text-neutral-800'}`}>
            {t}
          </button>
        ))}
      </div>
      <div className="mt-6">
        {tab === 'queue' && <ModerationQueue showToast={showToast} />}
        {tab === 'duplicates' && <DuplicatesTab showToast={showToast} />}
        {tab === 'decisions' && <DecisionsTab />}
      </div>
    </main>
  );
}

function ModerationQueue({ showToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [targetType, setTargetType] = useState('');
  const [actingId, setActingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (targetType) params.targetType = targetType;
      const { data } = await api.get('/admin/moderation/queue', { params });
      setItems(Array.isArray(data.items) ? data.items : Array.isArray(data.queue) ? data.queue : []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load queue.');
    } finally {
      setLoading(false);
    }
  }, [targetType]);

  useEffect(() => { load(); }, [load]);

  const action = async (item, canonical) => {
    setActingId(item.id || item._id);
    try {
      await api.post('/admin/moderation/actions', { targetType: item.targetType, targetId: item.id || item._id, action: canonical });
      showToast({ type: 'success', title: 'Action done' });
      load();
    } catch (requestError) {
      showToast({ type: 'error', title: 'Action failed', description: requestError.response?.data?.message || requestError.message });
    } finally {
      setActingId('');
    }
  };

  const bulkDismiss = async () => {
    const ids = items.filter((i) => i.targetType === 'report').map((i) => i.id || i._id).slice(0, 5);
    if (ids.length === 0) return;
    try {
      await api.post('/admin/moderation/bulk', { targetType: 'report', targetIds: ids, action: 'dismiss' });
      showToast({ type: 'success', title: 'Bulk done' });
      load();
    } catch (requestError) {
      showToast({ type: 'error', title: 'Bulk failed', description: requestError.response?.data?.message || requestError.message });
    }
  };

  if (loading) return <p className="text-sm text-neutral-500">Loading…</p>;
  if (error) return <p className="text-sm text-red-700" role="alert">{error}</p>;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <select value={targetType} onChange={(e) => setTargetType(e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
          <option value="">All types</option>
          <option value="listing">Listing</option>
          <option value="review">Review</option>
          <option value="report">Report</option>
        </select>
        <button type="button" onClick={load} className="h-10 rounded-full border border-neutral-300 px-4 text-sm">Refresh</button>
        <button type="button" onClick={bulkDismiss} className="h-10 rounded-full bg-sky-600 px-4 text-xs font-medium text-white">Bulk dismiss reports</button>
      </div>
      <ul className="mt-6 space-y-3">
        {items.map((item) => (
          <li key={item.id || item._id} className="rounded-2xl border border-neutral-200 bg-white p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">{item.targetType} · {item.reason}</p>
            <p className="mt-1 text-sm text-neutral-700">{item.context?.title}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" disabled={actingId === (item.id || item._id)} onClick={() => action(item, 'dismiss')} className="h-8 rounded-full border border-neutral-300 px-3 text-xs">Dismiss</button>
              {item.targetType === 'review' && <button type="button" onClick={() => action(item, 'remove')} className="h-8 rounded-full border border-neutral-300 px-3 text-xs">Remove</button>}
              {item.targetType === 'listing' && <button type="button" onClick={() => action(item, 'reject')} className="h-8 rounded-full border border-neutral-300 px-3 text-xs">Reject</button>}
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 && <p className="mt-8 text-sm text-neutral-500">No items.</p>}
    </div>
  );
}

function DuplicatesTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/duplicates');
      setItems(Array.isArray(data.suggestions) ? data.suggestions : Array.isArray(data.items) ? data.items : []);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const dismiss = async (id) => {
    await api.post(`/admin/duplicates/${id}/dismiss`, { reason: 'Dismissed by admin.' });
    load();
  };
  const merge = async (s) => {
    const primary = s.listings?.[0]?.id;
    await api.post(`/admin/duplicates/${s._id}/merge`, { primaryListingId: primary });
    load();
  };

  if (loading) return <p className="text-sm text-neutral-500">Loading…</p>;
  return (
    <ul className="space-y-3">
      {items.map((s) => (
        <li key={s._id} className="rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-xs text-neutral-500">Confidence: {s.confidence} · { (s.signals || []).join(', ') }</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => dismiss(s._id)} className="h-8 rounded-full border border-neutral-300 px-3 text-xs">Dismiss</button>
            <button type="button" onClick={() => merge(s)} className="h-8 rounded-full bg-sky-600 px-3 text-xs text-white">Merge</button>
          </div>
        </li>
      ))}
      {items.length === 0 && <p className="text-sm text-neutral-500">No suggestions.</p>}
    </ul>
  );
}

function DecisionsTab() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api.get('/admin/decisions').then(({ data }) => {
      setItems(Array.isArray(data.decisions) ? data.decisions : []);
    }).finally(() => setLoading(false));
  }, []);
  if (loading) return <p className="text-sm text-neutral-500">Loading…</p>;
  return (
    <ul className="space-y-2">
      {items.map((d) => (
        <li key={d._id} className="rounded-xl border border-neutral-200 bg-white p-3 text-sm">
          {new Date(d.createdAt).toLocaleString()} · {d.action} · {d.targetType} · {String(d.targetId)}
        </li>
      ))}
      {items.length === 0 && <p className="text-sm text-neutral-500">No decisions.</p>}
    </ul>
  );
}