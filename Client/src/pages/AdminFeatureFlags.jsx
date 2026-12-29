import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

export default function AdminFeatureFlags() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingKey, setEditingKey] = useState('');
  const [draftDescription, setDraftDescription] = useState('');

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const { data } = await api.get('/feature-flags');
      setFlags(Array.isArray(data.flags) ? data.flags : []);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load feature flags.',
      );
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const toggleFlag = async (flag) => {
    try {
      const { data } = await api.patch(`/feature-flags/${flag.key}`, {
        enabled: !flag.enabled,
      });
      setFlags((current) =>
        current.map((item) =>
          item.key === flag.key ? data.flag : item,
        ),
      );
      showToast({
        type: 'success',
        title: 'Flag updated',
        description: `${flag.key} is now ${data.flag.enabled ? 'enabled' : 'disabled'}.`,
      });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Update failed',
        description:
          requestError.response?.data?.message || requestError.message,
      });
    }
  };

  const saveDescription = async (flag) => {
    try {
      const { data } = await api.patch(`/feature-flags/${flag.key}`, {
        description: draftDescription,
      });
      setFlags((current) =>
        current.map((item) =>
          item.key === flag.key ? data.flag : item,
        ),
      );
      setEditingKey('');
      showToast({ type: 'success', title: 'Description saved' });
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description:
          requestError.response?.data?.message || requestError.message,
      });
    }
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <h1 className="font-serif text-3xl font-semibold text-neutral-900">
        Feature flags
      </h1>
      <p className="mt-2 text-sm text-neutral-500">
        Enable or disable platform features.
      </p>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-neutral-200 text-sm">
            <thead className="bg-neutral-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Key</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Enabled</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Description</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {flags.map((flag) => (
                <tr key={flag.key}>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-800">
                    {flag.key}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleFlag(flag)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        flag.enabled ? 'bg-sky-600' : 'bg-neutral-300'
                      }`}
                      aria-pressed={flag.enabled}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          flag.enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-4 py-3 text-neutral-600">
                    {editingKey === flag.key ? (
                      <input
                        value={draftDescription}
                        onChange={(e) => setDraftDescription(e.target.value)}
                        className="h-9 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                      />
                    ) : (
                      flag.description || '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {editingKey === flag.key ? (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveDescription(flag)}
                          className="h-8 rounded-full bg-sky-600 px-3 text-xs text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingKey('')}
                          className="h-8 rounded-full border border-neutral-300 px-3 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKey(flag.key);
                          setDraftDescription(flag.description || '');
                        }}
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
