import { useCallback, useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';

const emptyForm = {
  title: '',
  body: '',
  audience: 'all',
  style: 'info',
  actionLabel: '',
  actionUrl: '',
  startsAt: '',
  endsAt: '',
  active: true,
};

const toLocal = (value) => {
  if (!value) return '';
  const date = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const styleClasses = {
  info: 'border-neutral-200 bg-neutral-50 text-neutral-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

export default function AdminAnnouncements() {
  const { user } = useOutletContext();
  const { showToast } = useToast();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [preview, setPreview] = useState(false);

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    setLoading(true);
    try {
      const params = filter === 'all' ? '' : `?status=${filter}`;
      const { data } = await api.get(`/admin/announcements${params}`);
      setAnnouncements(Array.isArray(data.announcements) ? data.announcements : []);
      setError('');
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          'Unable to load announcements.',
      );
    } finally {
      setLoading(false);
    }
  }, [user?.role, filter]);

  useEffect(() => {
    load();
  }, [load]);

  if (user?.role !== 'admin') return <Navigate to="/" replace />;

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
    setPreview(false);
  };

  const openEdit = (item) => {
    setEditingId(item._id);
    setForm({
      title: item.title || '',
      body: item.body || '',
      audience: item.audience || 'all',
      style: item.style || 'info',
      actionLabel: item.actionLabel || '',
      actionUrl: item.actionUrl || '',
      startsAt: toLocal(item.startsAt),
      endsAt: toLocal(item.endsAt),
      active: item.active !== false,
    });
    setShowForm(true);
    setPreview(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      title: form.title,
      body: form.body,
      audience: form.audience,
      style: form.style,
      actionLabel: form.actionLabel || undefined,
      actionUrl: form.actionUrl || undefined,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      active: form.active,
    };
    try {
      if (editingId) {
        await api.patch(`/admin/announcements/${editingId}`, payload);
        showToast({ type: 'success', title: 'Announcement updated' });
      } else {
        await api.post('/admin/announcements', payload);
        showToast({ type: 'success', title: 'Announcement created' });
      }
      setShowForm(false);
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Save failed',
        description: requestError.response?.data?.message || requestError.message,
      });
    }
  };

  const remove = async (item) => {
    if (!window.confirm('Delete this announcement?')) return;
    try {
      await api.delete(`/admin/announcements/${item._id}`);
      showToast({ type: 'success', title: 'Announcement deleted' });
      load();
    } catch (requestError) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: requestError.response?.data?.message || requestError.message,
      });
    }
  };

  const statusLabel = (item) => {
    const now = new Date();
    if (!item.active) return 'Disabled';
    if (new Date(item.startsAt) > now) return 'Upcoming';
    if (new Date(item.endsAt) <= now) return 'Expired';
    return 'Active';
  };

  return (
    <main id="main-content" className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
      <BackButton to="/" label="Back" className="mb-6" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-neutral-900">
            Announcements
          </h1>
          <p className="mt-2 text-sm text-neutral-500">
            Create and manage site-wide banners.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
        >
          New announcement
        </button>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {['all', 'active', 'upcoming', 'expired'].map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`h-9 rounded-full border px-4 text-sm font-medium capitalize transition-colors ${
              filter === value
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      {error && <p className="mt-4 text-sm text-red-700" role="alert">{error}</p>}

      {loading ? (
        <p className="mt-8 text-sm text-neutral-500">Loading…</p>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-neutral-200 text-sm">
            <thead className="bg-neutral-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Title</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Audience</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Style</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Status</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Window</th>
                <th className="px-4 py-3 text-left font-medium text-neutral-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {announcements.map((item) => (
                <tr key={item._id}>
                  <td className="px-4 py-3 text-neutral-800">{item.title}</td>
                  <td className="px-4 py-3 text-neutral-600">{item.audience}</td>
                  <td className="px-4 py-3 text-neutral-600">{item.style}</td>
                  <td className="px-4 py-3 text-neutral-600">{statusLabel(item)}</td>
                  <td className="px-4 py-3 text-xs text-neutral-500">
                    {new Date(item.startsAt).toLocaleString()} – {new Date(item.endsAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="h-8 rounded-full border border-neutral-300 px-3 text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(item)}
                        className="h-8 rounded-full border border-neutral-300 px-3 text-xs text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={submit}
            className="w-full max-w-2xl space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h2 className="font-serif text-2xl font-semibold text-neutral-900">
              {editingId ? 'Edit announcement' : 'New announcement'}
            </h2>

            <div className="space-y-2">
              <label className="text-sm font-medium text-neutral-700">Title</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                maxLength={120}
                required
                className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-neutral-700">Body</label>
              <textarea
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                maxLength={500}
                required
                rows={4}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Audience</label>
                <select
                  value={form.audience}
                  onChange={(e) => setForm({ ...form, audience: e.target.value })}
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                >
                  <option value="all">All</option>
                  <option value="buyers">Buyers</option>
                  <option value="agents">Agents</option>
                  <option value="admins">Admins</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Style</label>
                <select
                  value={form.style}
                  onChange={(e) => setForm({ ...form, style: e.target.value })}
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="success">Success</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Action label</label>
                <input
                  value={form.actionLabel}
                  onChange={(e) => setForm({ ...form, actionLabel: e.target.value })}
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Action URL</label>
                <input
                  value={form.actionUrl}
                  onChange={(e) => setForm({ ...form, actionUrl: e.target.value })}
                  placeholder="https://... or /path"
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Starts at</label>
                <input
                  type="datetime-local"
                  value={form.startsAt}
                  onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
                  required
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-neutral-700">Ends at</label>
                <input
                  type="datetime-local"
                  value={form.endsAt}
                  onChange={(e) => setForm({ ...form, endsAt: e.target.value })}
                  required
                  className="h-10 w-full rounded-lg border border-neutral-200 px-3 text-sm"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active
            </label>

            {preview && (
              <div className={`rounded-lg border p-3 ${styleClasses[form.style] || styleClasses.info}`}>
                <p className="text-sm font-medium">{form.title || 'Title'}</p>
                <p className="text-sm opacity-90">{form.body || 'Body'}</p>
                {form.actionUrl && (
                  <span className="text-sm font-medium underline underline-offset-4">
                    {form.actionLabel || 'Learn more'}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreview((value) => !value)}
                className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-700"
              >
                {preview ? 'Hide preview' : 'Preview'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="h-10 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-10 rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
              >
                {editingId ? 'Save changes' : 'Create'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
