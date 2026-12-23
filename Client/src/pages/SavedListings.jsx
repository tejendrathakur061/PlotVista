import { useState } from 'react';
import { Link } from 'react-router';
import { Copy, Heart, Pencil, Plus, Trash2, X } from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ListingResultCard from '@/components/search/ListingResultCard';
import api from '@/lib/api';
import { useSaved } from '@/components/shared/useSaved';
import { useToast } from '@/components/shared/useToast';
import BackButton from '@/components/shared/BackButton';

/**
 * Saved listings page: the virtual "All saved" view plus the buyer's named
 * collections. Create, rename and delete live here. To add or remove a listing
 * from a collection, open the heart picker on any card.
 */
export default function SavedListings() {
  const { items, collections, memberships, reload } = useSaved();
  const { showToast } = useToast();
  const [selectedId, setSelectedId] = useState('all');
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareNameDraft, setShareNameDraft] = useState(null);

  const activeCollection =
    collections.find((collection) => collection.id === selectedId) || null;
  const filterId = activeCollection ? activeCollection.id : 'all';

  const countFor = (collectionId) =>
    items.filter((item) =>
      memberships.get(String(item.id))?.has(collectionId),
    ).length;

  const visibleItems =
    filterId === 'all'
      ? items
      : items.filter((item) =>
          memberships.get(String(item.id))?.has(filterId),
        );

  const reportError = (error, fallback) =>
    showToast({
      type: 'error',
      title: 'Could not update collections',
      description: error.response?.data?.message || fallback,
    });

  const handleCreate = async (event) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    try {
      const { data } = await api.post('/collections', { name });
      setNewName('');
      await reload();
      if (data?.collection?.id) setSelectedId(data.collection.id);
    } catch (error) {
      reportError(error, 'Unable to create the collection.');
    } finally {
      setCreating(false);
    }
  };

  const startRename = () => {
    if (!activeCollection) return;
    setRenameValue(activeCollection.name);
    setConfirmDelete(false);
    setRenaming(true);
  };

  const handleRename = async (event) => {
    event.preventDefault();
    if (!activeCollection) return;
    const name = renameValue.trim();
    if (!name) return;
    setBusy(true);
    try {
      await api.patch(`/collections/${activeCollection.id}`, { name });
      setRenaming(false);
      await reload();
    } catch (error) {
      reportError(error, 'Unable to rename the collection.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!activeCollection) return;
    setBusy(true);
    try {
      await api.delete(`/collections/${activeCollection.id}`);
      setConfirmDelete(false);
      setSelectedId('all');
      await reload();
      showToast({
        type: 'success',
        title: 'Collection deleted',
        description: 'Listings that were only in this collection are no longer saved.',
      });
    } catch (error) {
      reportError(error, 'Unable to delete the collection.');
    } finally {
      setBusy(false);
    }
  };

  const selectCollection = (id) => {
    setSelectedId(id);
    setRenaming(false);
    setConfirmDelete(false);
    setShareNameDraft(null);
  };

  const shareUrl = activeCollection?.shareToken
    ? `${window.location.origin}/collections/${activeCollection.shareToken}`
    : '';

  const togglePublic = async () => {
    if (!activeCollection) return;
    const nextPublic = !activeCollection.isPublic;
    setShareBusy(true);
    try {
      await api.patch(`/collections/${activeCollection.id}/share`, {
        isPublic: nextPublic,
      });
      setShareNameDraft(null);
      await reload();
      showToast({
        type: 'success',
        title: nextPublic ? 'Collection is public' : 'Sharing turned off',
        description: nextPublic
          ? 'Anyone with the link can see its live listings. Your name is not shown.'
          : 'The old link no longer works.',
      });
    } catch (error) {
      reportError(error, 'Unable to update sharing for this collection.');
    } finally {
      setShareBusy(false);
    }
  };

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast({
        type: 'success',
        title: 'Link copied',
        description: 'Paste the link to share this collection.',
      });
    } catch {
      showToast({
        type: 'error',
        title: 'Could not copy the link',
        description: 'Select the link and copy it by hand.',
      });
    }
  };

  const savePublicName = async (event) => {
    event.preventDefault();
    if (!activeCollection) return;
    const value = (shareNameDraft ?? activeCollection.publicName ?? '').trim();
    setShareBusy(true);
    try {
      await api.patch(`/collections/${activeCollection.id}/share`, {
        isPublic: true,
        publicName: value,
      });
      setShareNameDraft(null);
      await reload();
      showToast({
        type: 'success',
        title: 'Public title saved',
        description: value
          ? `The shared page now shows “${value}”.`
          : 'The shared page uses the collection name.',
      });
    } catch (error) {
      reportError(error, 'Unable to save the public title.');
    } finally {
      setShareBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-6 pb-24 pt-28 lg:px-10">
        <BackButton to="/" label="Back" className="mb-6" />
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-neutral-500">
          Saved listings
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-neutral-900">
          Your collections
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Keep the homes you love in one place. Open the heart on any card to
          add or remove a listing.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => selectCollection('all')}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
              filterId === 'all'
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
            }`}
          >
            All saved
            <span
              className={
                filterId === 'all' ? 'text-white/70' : 'text-neutral-500'
              }
            >
              {items.length}
            </span>
          </button>

          {collections.map((collection) => (
            <button
              key={collection.id}
              type="button"
              onClick={() => selectCollection(collection.id)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
                filterId === collection.id
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300'
              }`}
            >
              {collection.name}
              <span
                className={
                  filterId === collection.id
                    ? 'text-white/70'
                    : 'text-neutral-500'
                }
              >
                {countFor(collection.id)}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={60}
              placeholder="New collection name"
              aria-label="New collection name"
              className="h-9 w-56 rounded-full border border-neutral-300 px-4 text-sm text-neutral-900 outline-none focus:border-neutral-900"
            />
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-50"
            >
              <Plus size={15} aria-hidden="true" />
              {creating ? 'Creating…' : 'Create'}
            </button>
          </form>

          {activeCollection && !renaming && !confirmDelete && (
            <div className="flex items-center gap-3 text-sm">
              <button
                type="button"
                onClick={startRename}
                className="inline-flex items-center gap-1.5 font-medium text-neutral-600 transition-colors hover:text-neutral-900"
              >
                <Pencil size={14} aria-hidden="true" />
                Rename
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 font-medium text-neutral-600 transition-colors hover:text-red-700"
              >
                <Trash2 size={14} aria-hidden="true" />
                Delete
              </button>
            </div>
          )}

          {activeCollection && renaming && (
            <form onSubmit={handleRename} className="flex gap-2">
              <input
                type="text"
                value={renameValue}
                onChange={(event) => setRenameValue(event.target.value)}
                maxLength={60}
                aria-label="Collection name"
                autoFocus
                className="h-9 w-56 rounded-full border border-neutral-300 px-4 text-sm text-neutral-900 outline-none focus:border-neutral-900"
              />
              <button
                type="submit"
                disabled={busy || !renameValue.trim()}
                className="h-9 rounded-full bg-sky-600 px-4 text-sm font-medium text-white hover:bg-sky-700 disabled:opacity-50"
              >
                {busy ? 'Saving…' : 'Save name'}
              </button>
              <button
                type="button"
                onClick={() => setRenaming(false)}
                className="inline-flex h-9 items-center rounded-full px-3 text-sm text-neutral-500 hover:text-neutral-900"
              >
                Cancel
              </button>
            </form>
          )}

          {activeCollection && confirmDelete && (
            <div className="flex items-center gap-3 text-sm">
              <span className="text-neutral-600">
                Delete “{activeCollection.name}”?
              </span>
              <button
                type="button"
                onClick={handleDelete}
                disabled={busy}
                className="font-medium text-red-700 underline underline-offset-4 disabled:opacity-60"
              >
                {busy ? 'Deleting…' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={busy}
                className="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-900"
              >
                <X size={14} aria-hidden="true" />
                Cancel
              </button>
            </div>
          )}
        </div>

        {activeCollection && (
          <div className="mt-5 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-neutral-900">
                  Share this collection
                </p>
                <p className="mt-0.5 text-xs leading-5 text-neutral-500">
                  {activeCollection.isPublic
                    ? 'Anyone with the link can see its live listings. Your name is not shown.'
                    : 'Private. Only you can see this collection.'}
                </p>
              </div>
              <button
                type="button"
                onClick={togglePublic}
                disabled={shareBusy}
                role="switch"
                aria-checked={activeCollection.isPublic}
                className={`inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors disabled:opacity-50 ${
                  activeCollection.isPublic
                    ? 'border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50'
                    : 'border-sky-600 bg-sky-600 text-white hover:bg-sky-700'
                }`}
              >
                {activeCollection.isPublic ? 'Make private' : 'Make public'}
              </button>
            </div>

            {activeCollection.isPublic && activeCollection.shareToken && (
              <div className="mt-4 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Share link"
                    onFocus={(event) => event.target.select()}
                    className="h-9 min-w-0 flex-1 rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-700 outline-none"
                  />
                  <button
                    type="button"
                    onClick={copyShareLink}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50"
                  >
                    <Copy size={14} aria-hidden="true" />
                    Copy link
                  </button>
                  <Link
                    to={`/collections/${activeCollection.shareToken}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center rounded-full px-4 text-sm font-medium text-neutral-600 underline-offset-4 hover:text-neutral-900 hover:underline"
                  >
                    Open
                  </Link>
                </div>
                <form onSubmit={savePublicName} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={shareNameDraft ?? activeCollection.publicName ?? ''}
                    onChange={(event) => setShareNameDraft(event.target.value)}
                    maxLength={80}
                    placeholder="Optional public title (your name is never shown)"
                    aria-label="Optional public title"
                    className="h-9 min-w-0 flex-1 rounded-full border border-neutral-300 bg-white px-4 text-sm text-neutral-900 outline-none focus:border-neutral-900"
                  />
                  <button
                    type="submit"
                    disabled={shareBusy}
                    className="inline-flex h-9 items-center rounded-full border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-800 transition-colors hover:bg-neutral-50 disabled:opacity-50"
                  >
                    Save title
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {visibleItems.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-neutral-300 px-6 py-16 text-center">
            <Heart
              size={26}
              aria-hidden="true"
              className="mx-auto text-neutral-300"
            />
            {filterId === 'all' ? (
              <>
                <h2 className="mt-4 font-serif text-2xl font-semibold text-neutral-900">
                  No saved listings yet
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                  Tap the heart on any listing to keep it here.
                </p>
                <Link
                  to="/search"
                  className="mt-6 inline-flex h-10 items-center rounded-full bg-sky-600 px-5 text-sm font-medium text-white hover:bg-sky-700"
                >
                  Browse live listings
                </Link>
              </>
            ) : (
              <>
                <h2 className="mt-4 font-serif text-2xl font-semibold text-neutral-900">
                  Nothing in {activeCollection?.name} yet
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-neutral-500">
                  Use the heart on any listing, then choose this collection.
                </p>
              </>
            )}
          </div>
        ) : (
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((listing) => (
              <ListingResultCard key={listing.id} listing={listing} />
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}
