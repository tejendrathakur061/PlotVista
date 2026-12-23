import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Bookmark,
  Pencil,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useToast } from '@/components/shared/useToast';
import api from '@/lib/api';
import BackButton from '@/components/shared/BackButton';
import {
  DEFAULT_MAX_SAVED_SEARCHES,
  criteriaToSearchUrl,
  describeSavedSearchCriteria,
  isBroadSavedSearch,
} from '@/lib/savedSearchCriteria';

const sameId = (a, b) => String(a?._id) === String(b?._id);

/**
 * Saved searches management page (Stage 4).
 *
 * Lists the signed-in user's searches, lets them rename, toggle alerts, run a
 * search with the stored criteria, and delete a search with confirmation.
 */
export default function SavedSearches() {
  const { showToast } = useToast();
  const [savedSearches, setSavedSearches] = useState([]);
  const [maxSavedSearches, setMaxSavedSearches] = useState(
    DEFAULT_MAX_SAVED_SEARCHES,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    api
      .get('/saved-searches')
      .then(({ data }) => {
        if (!active) return;
        setSavedSearches(
          Array.isArray(data?.savedSearches) ? data.savedSearches : [],
        );
        setMaxSavedSearches(
          Number(data?.maxSavedSearches) || DEFAULT_MAX_SAVED_SEARCHES,
        );
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(
          error.response?.data?.message ||
            error.message ||
            'Unable to load your saved searches.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  const updateRow = (updated) => {
    if (!updated?._id) return;
    setSavedSearches((current) =>
      current.map((row) => (sameId(row, updated) ? { ...row, ...updated } : row)),
    );
  };

  const startEdit = (row) => {
    setEditingId(row._id);
    setEditName(row.name || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
  };

  const handleRename = async (event, row) => {
    event.preventDefault();
    const name = editName.trim();
    if (!name) return;
    const key = `name:${row._id}`;
    setBusyKey(key);
    try {
      const { data } = await api.patch(`/saved-searches/${row._id}`, { name });
      updateRow(data?.savedSearch || { ...row, name });
      cancelEdit();
      showToast({
        type: 'success',
        title: 'Search renamed',
        description: `This search is now called “${name}”.`,
      });
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not rename search',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to update this saved search.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleAlerts = async (row) => {
    const next = !row.alertEnabled;
    const key = `alert:${row._id}`;
    setBusyKey(key);
    setSavedSearches((current) =>
      current.map((item) =>
        sameId(item, row) ? { ...item, alertEnabled: next } : item,
      ),
    );
    try {
      const { data } = await api.patch(`/saved-searches/${row._id}`, {
        alertEnabled: next,
      });
      updateRow(data?.savedSearch || { ...row, alertEnabled: next });
      showToast({
        type: 'success',
        title: next ? 'Alerts turned on' : 'Alerts turned off',
        description: next
          ? `You will get alerts for “${row.name}”.`
          : `You will not get alerts for “${row.name}”.`,
      });
    } catch (error) {
      setSavedSearches((current) =>
        current.map((item) =>
          sameId(item, row) ? { ...item, alertEnabled: row.alertEnabled } : item,
        ),
      );
      showToast({
        type: 'error',
        title: 'Could not update alerts',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to update this saved search.',
      });
    } finally {
      setBusyKey('');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/saved-searches/${deleteTarget._id}`);
      setSavedSearches((current) =>
        current.filter((row) => !sameId(row, deleteTarget)),
      );
      showToast({
        type: 'success',
        title: 'Saved search deleted',
        description: `“${deleteTarget.name}” and its alerts were removed.`,
      });
      setDeleteTarget(null);
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Could not delete search',
        description:
          error.response?.data?.message ||
          error.message ||
          'Unable to delete this saved search.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const atLimit = savedSearches.length >= maxSavedSearches;

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
              Saved searches
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
              Your saved searches
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-neutral-500">
              Keep the searches that matter. Turn alerts on to hear when new
              listings match.
            </p>
          </div>
          {!loading && savedSearches.length > 0 && (
            <p className="shrink-0 text-xs text-neutral-500">
              {savedSearches.length} of {maxSavedSearches} saved
            </p>
          )}
        </div>

        {!loading && atLimit && savedSearches.length > 0 && (
          <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            You have reached the limit of {maxSavedSearches} saved searches.
            Delete one to save another.
          </p>
        )}

        {loading ? (
          <p className="mt-10 text-sm text-neutral-500" role="status">
            Loading your saved searches…
          </p>
        ) : loadError ? (
          <div className="mt-10 rounded-2xl border border-red-200 bg-red-50 px-6 py-8 text-center">
            <p className="text-sm text-red-800" role="alert">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => setReloadToken((value) => value + 1)}
              className="mt-4 inline-flex h-9 items-center rounded-full border border-red-300 bg-white px-4 text-sm font-medium text-red-800 hover:bg-red-100"
            >
              Try again
            </button>
          </div>
        ) : savedSearches.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <Bookmark
              size={28}
              aria-hidden="true"
              className="mx-auto text-neutral-300"
            />
            <h2 className="mt-4 font-serif text-2xl font-semibold text-neutral-900">
              You haven&apos;t saved any searches yet
            </h2>
            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
              Save a search from the results page to keep it here and get
              alerts when new listings match it.
            </p>
            <Link
              to="/search"
              className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
            >
              Explore listings
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-4">
            {savedSearches.map((row) => {
              const labels = describeSavedSearchCriteria(row.criteria);
              const broadSearch = isBroadSavedSearch(row.criteria);
              const editing = String(editingId) === String(row._id);
              const savingName = busyKey === `name:${row._id}`;
              const togglingAlerts = busyKey === `alert:${row._id}`;
              return (
                <li
                  key={row._id}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6"
                >
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 flex-1">
                      {editing ? (
                        <form
                          onSubmit={(event) => handleRename(event, row)}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <input
                            type="text"
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            maxLength={80}
                            autoFocus
                            aria-label="Saved search name"
                            className="h-9 min-w-0 flex-1 rounded-full border border-neutral-300 px-4 text-sm text-neutral-900 outline-none focus:border-neutral-900"
                          />
                          <button
                            type="submit"
                            disabled={savingName || !editName.trim()}
                            className="h-9 rounded-full bg-sky-600 px-4 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
                          >
                            {savingName ? 'Saving…' : 'Save name'}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={savingName}
                            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm text-neutral-500 hover:text-neutral-900 disabled:opacity-50"
                          >
                            <X size={14} aria-hidden="true" />
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          title="Edit search name"
                          className="group inline-flex max-w-full items-center gap-2 text-left"
                        >
                          <span className="truncate font-serif text-xl font-semibold text-neutral-900 group-hover:underline group-hover:underline-offset-4">
                            {row.name}
                          </span>
                          <Pencil
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-neutral-500 transition-colors group-hover:text-neutral-700"
                          />
                        </button>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {labels.map((label, index) => (
                          <span
                            key={`${label}-${index}`}
                            className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs text-neutral-600"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      {broadSearch && (
                        <p className="mt-2 text-xs text-amber-700">
                          Broad search — matches every new listing.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      <div className="flex h-9 items-center gap-2 rounded-full border border-neutral-200 px-3">
                        <span className="text-xs font-medium text-neutral-600">
                          {row.alertEnabled ? 'Alerts on' : 'Alerts off'}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(row.alertEnabled)}
                          aria-label={`Alerts for ${row.name}`}
                          onClick={() => handleToggleAlerts(row)}
                          disabled={togglingAlerts}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50 ${
                            row.alertEnabled
                              ? 'bg-sky-600'
                              : 'bg-neutral-300'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-block size-4 rounded-full bg-white shadow-sm transition-transform ${
                              row.alertEnabled ? 'translate-x-4' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                      </div>

                      <Link
                        to={criteriaToSearchUrl(row.criteria)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-50"
                      >
                        <Play size={14} aria-hidden="true" />
                        Run search
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        aria-label={`Delete ${row.name}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-200 px-4 text-sm font-medium text-neutral-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <Footer />

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleting) {
              setDeleteTarget(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-saved-search-title"
            className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h2
              id="delete-saved-search-title"
              className="font-serif text-2xl font-semibold text-neutral-900"
            >
              Delete saved search?
            </h2>
            <p className="mt-3 text-sm leading-6 text-neutral-600">
              “{deleteTarget.name}” will be removed, along with its alert
              history. This cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="h-10 rounded-full bg-red-700 px-5 text-sm font-medium text-white transition-colors hover:bg-red-800 disabled:opacity-60"
              >
                {deleting ? 'Deleting…' : 'Delete search'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
