import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AdminDuplicates() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('pending');
  const [actingId, setActingId] = useState('');
  const [primaryChoice, setPrimaryChoice] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter && statusFilter !== 'all' ? { status: statusFilter } : {};
      const { data } = await api.get('/admin/duplicates', { params });
      setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : Array.isArray(data.items) ? data.items : []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load suggestions.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    load();
    return undefined;
  }, [user?.role, load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const dismiss = async (suggestion) => {
    setActingId(suggestion._id);
    try {
      await api.post(`/admin/duplicates/${suggestion._id}/dismiss`, { reason: 'Dismissed by admin.' });
      showToast({ type: 'success', title: 'Suggestion dismissed' });
      load();
    } catch (requestError) {
      showToast({ type: 'error', title: 'Could not dismiss', description: requestError.response?.data?.message || requestError.message });
    } finally {
      setActingId('');
    }
  };

  const merge = async (suggestion) => {
    const primaryListingId = primaryChoice[suggestion._id] || (suggestion.listings?.[0]?.id);
    if (!primaryListingId) {
      showToast({ type: 'error', title: 'Choose a primary listing' });
      return;
    }
    setActingId(suggestion._id);
    try {
      await api.post(`/admin/duplicates/${suggestion._id}/merge`, { primaryListingId });
      showToast({ type: 'success', title: 'Listings merged' });
      load();
    } catch (requestError) {
      showToast({ type: 'error', title: 'Could not merge', description: requestError.response?.data?.message || requestError.message });
    } finally {
      setActingId('');
    }
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">Duplicate suggestions</h1>
      <p className="mt-2 text-sm text-neutral-500">Review potential duplicate listings and merge or dismiss.</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-lg border border-neutral-200 bg-white px-3 text-sm">
          <option value="pending">Pending</option>
          <option value="merged">Merged</option>
          <option value="dismissed">Dismissed</option>
          <option value="all">All</option>
        </select>
        <button type="button" onClick={load} className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-800 hover:bg-neutral-50">Refresh</button>
      </div>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : suggestions.length === 0 ? (
        <p className="mt-8 text-sm text-neutral-500">No suggestions.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {suggestions.map((suggestion) => (
            <li key={suggestion._id} className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-neutral-500">
                    Confidence: {suggestion.confidence} · Signals: {(suggestion.signals || []).join(', ')}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">Status: {suggestion.status}</p>
                </div>
                {suggestion.status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={actingId === suggestion._id}
                      onClick={() => dismiss(suggestion)}
                      className="h-9 rounded-full border border-neutral-300 px-4 text-xs font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={actingId === suggestion._id}
                      onClick={() => merge(suggestion)}
                      className="h-9 rounded-full bg-sky-600 px-4 text-xs font-medium text-white hover:bg-sky-700 disabled:opacity-60"
                    >
                      Merge
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {(suggestion.listings || []).map((listing) => (
                  <div key={listing.id} className="rounded-xl border border-neutral-200 p-4">
                    <p className="text-sm font-medium text-neutral-900">{listing.title || listing.id}</p>
                    <p className="text-xs text-neutral-500">{listing.address}</p>
                    <p className="text-xs text-neutral-500">{listing.listingMode} · {listing.propertyType} · {listing.stage}</p>
                    {suggestion.status === 'pending' && (
                      <label className="mt-3 flex items-center gap-2 text-xs">
                        <input
                          type="radio"
                          name={`primary-${suggestion._id}`}
                          value={listing.id}
                          checked={(primaryChoice[suggestion._id] || suggestion.listings?.[0]?.id) === listing.id}
                          onChange={() => setPrimaryChoice((prev) => ({ ...prev, [suggestion._id]: listing.id }))}
                        />
                        Keep as primary
                      </label>
                    )}
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}