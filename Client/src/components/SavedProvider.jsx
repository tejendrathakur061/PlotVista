import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import api from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useToast } from '@/components/shared/useToast';
import SavedContext from '@/components/shared/savedContext';

const EMPTY_IDS = new Set();
const EMPTY_MEMBERSHIPS = new Map();
const EMPTY_STATE = {
  userId: null,
  items: [],
  ids: EMPTY_IDS,
  memberships: EMPTY_MEMBERSHIPS,
  collections: [],
};

const buildState = (userId, items, collections) => {
  const ids = new Set();
  const memberships = new Map();
  for (const item of items) {
    const id = String(item.id);
    ids.add(id);
    memberships.set(id, new Set((item.collectionIds || []).map(String)));
  }
  return { userId, items, ids, memberships, collections };
};

/**
 * Stage 1 (Phase 2): one source of truth for the signed-in user's saved
 * listings and named collections.
 *
 * - On sign-in it loads GET /api/saved (Active listings, with collectionIds)
 *   and GET /api/collections (collections and counts).
 * - saveToCollections sets the exact collections for one listing. The heart
 *   changes at once (optimistic), then the server is called. If the server
 *   refuses, the change is reverted and a toast says why.
 * - An empty collection set unsaves the listing.
 */
export function SavedProvider({ children }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const userId = user?.id ?? null;
  // Data belongs to the user it was loaded for, so a sign-out or an account
  // switch shows no saved hearts before the new data loads.
  const [state, setState] = useState(EMPTY_STATE);
  const current = state.userId === userId ? state : EMPTY_STATE;

  const reload = useCallback(async () => {
    if (!userId) return;
    try {
      const [savedRes, collectionsRes] = await Promise.all([
        api.get('/saved'),
        api.get('/collections'),
      ]);
      setState(
        buildState(
          userId,
          savedRes.data?.items || [],
          collectionsRes.data?.collections || [],
        ),
      );
    } catch {
      // A failed load leaves the previous view. The next action retries.
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    Promise.all([api.get('/saved'), api.get('/collections')])
      .then(([savedRes, collectionsRes]) => {
        if (!active) return;
        setState(
          buildState(
            userId,
            savedRes.data?.items || [],
            collectionsRes.data?.collections || [],
          ),
        );
      })
      .catch(() => {
        // A failed load leaves the hearts empty. The next sign-in retries.
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const isSaved = useCallback(
    (listingId) => current.ids.has(String(listingId)),
    [current],
  );

  const saveToCollections = useCallback(
    async (listingId, collectionIds, options = {}) => {
      if (!user) return false;
      const id = String(listingId);
      const nextIds = [...new Set(collectionIds.map(String))];
      const previous = current;
      const nextSaved = new Set(previous.ids);
      const nextMemberships = new Map(previous.memberships);
      if (nextIds.length > 0) {
        nextSaved.add(id);
        nextMemberships.set(id, new Set(nextIds));
      } else {
        nextSaved.delete(id);
        nextMemberships.delete(id);
      }

      setState({
        ...previous,
        userId,
        ids: nextSaved,
        memberships: nextMemberships,
      });

      try {
        const { data } = await api.put(`/saved/${id}/collections`, {
          collectionIds: nextIds,
          ensureDefault: Boolean(options.ensureDefault),
        });

        const savedIds = (data?.collectionIds || []).map(String);
        if (savedIds.length > 0) {
          const nameById = new Map(
            previous.collections.map((collection) => [
              String(collection.id),
              collection.name,
            ]),
          );
          const names = savedIds.map(
            (collectionId) => nameById.get(collectionId) || 'Favorites',
          );
          showToast({
            type: 'success',
            title: 'Listing saved',
            description: `Saved to ${names.join(', ')}.`,
          });
        } else {
          showToast({
            type: 'success',
            title: 'Removed from saved',
            description: 'This listing is no longer in your saved list.',
          });
        }

        // Refresh cards and counts (a first save also creates Favorites).
        reload();
        return true;
      } catch (error) {
        setState(previous);
        showToast({
          type: 'error',
          title:
            nextIds.length > 0
              ? 'Could not save listing'
              : 'Could not remove listing',
          description:
            error.response?.data?.message ||
            'The listing could not be updated. Please try again.',
        });
        return false;
      }
    },
    [user, userId, current, showToast, reload],
  );

  const value = useMemo(
    () => ({
      items: current.items,
      collections: current.collections,
      savedIds: current.ids,
      memberships: current.memberships,
      isSaved,
      saveToCollections,
      reload,
    }),
    [current, isSaved, saveToCollections, reload],
  );

  return (
    <SavedContext.Provider value={value}>{children}</SavedContext.Provider>
  );
}
