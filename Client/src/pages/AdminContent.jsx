import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AdminContent() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingKey, setEditingKey] = useState(null);
  const [draftValue, setDraftValue] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const { data } = await api.get('/admin/site-content');
      setItems(Array.isArray(data.content) ? data.content : []);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load site content.',
      );
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const startEdit = (item) => {
    setEditingKey(item.key);
    setDraftValue(item.value || '');
    setDraftDescription(item.description || '');
  };

  const cancelEdit = () => {
    setEditingKey(null);
    setDraftValue('');
    setDraftDescription('');
  };

  const saveEdit = async (item) => {
    try {
      await api.patch(`/admin/site-content/${encodeURIComponent(item.key)}`, {
        value: draftValue,
        description: draftDescription,
      });
      showToast({ type: 'success', title: 'Content updated' });
      cancelEdit();
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description: requestError.response?.data?.message || requestError.message,
      });
    }
  };

  const create = async (event) => {
    event.preventDefault();
    if (!newKey.trim() || !newValue.trim()) return;
    setCreating(true);
    try {
      await api.post('/admin/site-content', {
        key: newKey.trim(),
        value: newValue,
        description: newDescription || undefined,
      });
      showToast({ type: 'success', title: 'Content key created' });
      setNewKey('');
      setNewValue('');
      setNewDescription('');
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Create failed',
        description: requestError.response?.data?.message || requestError.message,
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">
        Site content
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        Edit the small set of high-value text shown across the site.
      </p>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      <form onSubmit={create} className="mt-8 grid gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:grid-cols-4">
        <input
          value={newKey}
          onChange={(e) => setNewKey(e.target.value)}
          placeholder="key"
          className="h-10 rounded-lg border border-neutral-200 px-3 text-sm"
        />
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="value"
          className="h-10 rounded-lg border border-neutral-200 px-3 text-sm sm:col-span-2"
        />
        <button
          type="submit"
          disabled={creating}
          className="h-10 rounded-full bg-sky-600 px-4 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-60"
        >
          {creating ? 'Creating…' : 'Add key'}
        </button>
      </form>

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-neutral-200 text-sm">
            <thead className="bg-neutral-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Key</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Value</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Description</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {items.map((item) => (
                <tr key={item.key}>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-800">{item.key}</td>
                  <td className="px-4 py-3 text-neutral-600">
                    {editingKey === item.key ? (
                      <textarea
                        value={draftValue}
                        onChange={(e) => setDraftValue(e.target.value)}
                        rows={3}
                        maxLength={1000}
                        className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                      />
                    ) : (
                      item.value
                    )}
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {editingKey === item.key ? (
                      <input
                        value={draftDescription}
                        onChange={(e) => setDraftDescription(e.target.value)}
                        className="h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                      />
                    ) : (
                      item.description || '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editingKey === item.key ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(item)}
                          className="h-8 rounded-full bg-sky-600 px-3 text-xs text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          className="h-8 rounded-full border border-neutral-300 px-3 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="h-8 rounded-full border border-neutral-300 px-3 text-xs"
                      >
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
