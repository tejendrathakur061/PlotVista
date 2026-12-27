import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import api from '@/lib/api';
import {
  readComparison,
  writeComparison,
  addComparisonId,
  removeComparisonId,
  clearComparisonStorage,
  COMPARISON_MAX_ITEMS,
} from '@/lib/comparisonStorage';

const ComparisonContext = createContext(null);

export function ComparisonProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id ?? user?._id ?? null;
  const [items, setItems] = useState(() => readComparison());
  const [loading, setLoading] = useState(false);
  const wasLoggedIn = useRef(!!user);

  const refreshServer = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await api.get('/comparisons/me');
      const ids = Array.isArray(data.ids)
        ? data.ids
        : (data.items || []).map((item) => item.id);
      setItems(ids);
      writeComparison([]);
    } catch {
      setItems(readComparison());
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (wasLoggedIn.current && !user) {
      // Retain the signed-in comparison as a guest list after logout.
      writeComparison(items);
    }
    wasLoggedIn.current = !!user;

    if (!user) {
      setItems(readComparison());
      return;
    }
    const local = readComparison();
    if (local.length === 0) {
      refreshServer();
      return;
    }
    let active = true;
    (async () => {
      // Server wins first; local items fill remaining slots (max 4).
      let serverIds = [];
      try {
        const { data } = await api.get('/comparisons/me');
        serverIds = Array.isArray(data.ids)
          ? data.ids
          : (data.items || []).map((item) => item.id);
      } catch {
        serverIds = [];
      }
      let capacity = COMPARISON_MAX_ITEMS - serverIds.length;
      for (const id of local) {
        if (serverIds.includes(id)) continue;
        if (capacity <= 0) break;
        try {
          await api.post(`/comparisons/${id}`);
          capacity -= 1;
          serverIds.push(id);
        } catch {
          // ignore per-item failures
        }
      }
      if (!active) return;
      writeComparison([]);
      await refreshServer();
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const add = useCallback(
    async (id) => {
      const listingId = String(id || '').trim();
      if (!listingId) return false;
      if (user) {
        try {
          await api.post(`/comparisons/${listingId}`);
          await refreshServer();
          return true;
        } catch {
          return false;
        }
      }
      const next = addComparisonId(listingId, items);
      if (next === items) return false;
      setItems(next);
      return true;
    },
    [user, items, refreshServer],
  );

  const remove = useCallback(
    async (id) => {
      const listingId = String(id || '').trim();
      if (!listingId) return;
      if (user) {
        try {
          await api.delete(`/comparisons/${listingId}`);
        } catch {
          // ignore
        }
        await refreshServer();
        return;
      }
      setItems(removeComparisonId(listingId, items));
    },
    [user, items, refreshServer],
  );

  const clear = useCallback(async () => {
    if (user) {
      try {
        await api.delete('/comparisons/me');
      } catch {
        // ignore
      }
      await refreshServer();
      return;
    }
    setItems(clearComparisonStorage());
  }, [user, refreshServer]);

  const value = {
    items,
    add,
    remove,
    clear,
    isFull: items.length >= COMPARISON_MAX_ITEMS,
    loading,
    maxItems: COMPARISON_MAX_ITEMS,
  };

  return (
    <ComparisonContext.Provider value={value}>
      {children}
    </ComparisonContext.Provider>
  );
}

export function useComparison() {
  const ctx = useContext(ComparisonContext);
  if (!ctx) throw new Error('useComparison must be used within ComparisonProvider');
  return ctx;
}
