import { useState } from 'react';
import { Heart, Plus, X } from 'lucide-react';
import api from '@/lib/api';
import { useSaved } from '@/components/shared/useSaved';

const DEFAULT_FAVORITES = '__favorites__';

const isFavorites = (collection) =>
  collection.name.trim().toLowerCase() === 'favorites';

/**
 * "Save to which collections?" picker.
 *
 * - A listing that is not saved yet starts with Favorites checked.
 * - A user with no collection yet sees a Favorites checkbox; the server creates
 *   the real Favorites collection on the first save.
 * - Unchecking every collection and saving removes the listing from saved.
 */
export default function SaveToCollectionDialog({ listingId, title, onClose }) {
  const { collections, memberships, saveToCollections, reload } = useSaved();
  const existing = memberships.get(String(listingId));
  const [selected, setSelected] = useState(() => {
    if (existing && existing.size > 0) return new Set(existing);
    if (collections.length === 0) return new Set([DEFAULT_FAVORITES]);
    const favorites = collections.find(isFavorites) || collections[0];
    return new Set([favorites.id]);
  });
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const hasCollections = collections.length > 0;

  const toggle = (id) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleCreate = async (event) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    setError('');
    try {
      const { data } = await api.post('/collections', { name });
      const created = data?.collection;
      if (created?.id) {
        setSelected((previous) => {
          const next = new Set(previous);
          next.delete(DEFAULT_FAVORITES);
          next.add(created.id);
          return next;
        });
      }
      setNewName('');
      setShowNew(false);
      await reload();
    } catch (createError) {
      setError(
        createError.response?.data?.message ||
          'Unable to create the collection.',
      );
    } finally {
      setCreating(false);
    }
  };

  const chosenIds = hasCollections
    ? collections
        .filter(
          (collection) =>
            selected.has(collection.id) ||
            (isFavorites(collection) && selected.has(DEFAULT_FAVORITES)),
        )
        .map((collection) => collection.id)
    : [];
  const ensureDefault =
    !hasCollections && selected.has(DEFAULT_FAVORITES);
  const willSave = chosenIds.length > 0 || ensureDefault;

  const handleSave = async () => {
    setSaving(true);
    setError('');
    const ok = await saveToCollections(listingId, chosenIds, {
      ensureDefault,
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center bg-neutral-950/40 p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-dialog-title"
        className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="save-dialog-title"
              className="font-serif text-xl font-semibold text-neutral-900"
            >
              Save to collections
            </h2>
            <p className="mt-1 line-clamp-1 text-sm text-neutral-500">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="rounded-full p-1.5 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-5 max-h-56 space-y-1.5 overflow-y-auto">
          {hasCollections ? (
            collections.map((collection) => (
              <li key={collection.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-800 transition-colors hover:border-neutral-300">
                  <input
                    type="checkbox"
                    checked={
                      selected.has(collection.id) ||
                      (isFavorites(collection) &&
                        selected.has(DEFAULT_FAVORITES))
                    }
                    onChange={() => toggle(collection.id)}
                    className="size-4 accent-neutral-900"
                  />
                  <span className="min-w-0 flex-1 truncate">
                    {collection.name}
                  </span>
                  {isFavorites(collection) && (
                    <span className="text-[11px] uppercase tracking-wider text-neutral-500">
                      Default
                    </span>
                  )}
                </label>
              </li>
            ))
          ) : (
            <li>
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-800 transition-colors hover:border-neutral-300">
                <input
                  type="checkbox"
                  checked={selected.has(DEFAULT_FAVORITES)}
                  onChange={() => toggle(DEFAULT_FAVORITES)}
                  className="size-4 accent-neutral-900"
                />
                <span className="min-w-0 flex-1">Favorites</span>
                <span className="text-[11px] uppercase tracking-wider text-neutral-500">
                  Default
                </span>
              </label>
            </li>
          )}
        </ul>

        {showNew ? (
          <form onSubmit={handleCreate} className="mt-3 flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={60}
              placeholder="Collection name"
              autoFocus
              className="h-9 min-w-0 flex-1 rounded-full border border-neutral-300 px-3.5 text-sm text-neutral-900 outline-none focus:border-neutral-900"
            />
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="h-9 shrink-0 rounded-full bg-sky-600 px-4 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
            >
              {creating ? 'Adding…' : 'Add'}
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900"
          >
            <Plus size={15} aria-hidden="true" />
            New collection
          </button>
        )}

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <p className="mt-4 text-xs leading-5 text-neutral-500">
          Uncheck every collection to remove this listing from saved.
        </p>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 rounded-full border border-neutral-300 px-5 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sky-600 px-5 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-50"
          >
            <Heart
              size={15}
              aria-hidden="true"
              className={willSave ? 'fill-current' : ''}
            />
            {saving ? 'Saving…' : willSave ? 'Save' : 'Remove from saved'}
          </button>
        </div>
      </div>
    </div>
  );
}
