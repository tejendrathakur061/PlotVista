import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';

const STORAGE_KEY = 'site_content_cache';

const SiteContentContext = createContext({
  content: {},
  loading: true,
  refresh: async () => {},
  getContent: (key, fallback = '') => fallback,
});

export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/site-content');
      const next = data?.content && typeof data.content === 'object' ? data.content : {};
      setContent(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
    } catch {
      // Keep cached content on failure.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const getContent = useCallback(
    (key, fallback = '') => {
      const value = content?.[key];
      return typeof value === 'string' && value.length > 0 ? value : fallback;
    },
    [content],
  );

  const value = useMemo(
    () => ({ content, loading, refresh, getContent }),
    [content, loading, refresh, getContent],
  );

  return (
    <SiteContentContext.Provider value={value}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
