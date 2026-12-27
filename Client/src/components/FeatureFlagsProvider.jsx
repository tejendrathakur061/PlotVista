import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import api from '@/lib/api';
import * as memoryCache from '@/lib/memoryCache';

const STORAGE_KEY = 'plotvista:featureFlags';
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

const FeatureFlagsContext = createContext({
  flags: {},
  loaded: false,
  refresh: async () => {},
  isEnabled: () => true,
});

const readCachedFlags = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export function FeatureFlagsProvider({ children }) {
  const [flags, setFlags] = useState(readCachedFlags);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const cached = memoryCache.get('feature-flags');
    if (cached) {
      setFlags(cached);
      setLoaded(true);
      return;
    }
    try {
      const { data } = await api.get('/feature-flags/public', { timeout: 8000 });
      const next = {};
      (data?.flags || []).forEach((flag) => {
        next[flag.key] = Boolean(flag.enabled);
      });
      memoryCache.set('feature-flags', next, 5 * 60 * 1000);
      setFlags(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
    } catch {
      // Keep cached flags on failure.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const refreshFeatureFlags = useCallback(() => {
    refresh();
  }, [refresh]);

  const isEnabled = useCallback(
    (key) => {
      if (Object.prototype.hasOwnProperty.call(flags, key)) {
        return Boolean(flags[key]);
      }
      return true; // Fail open so existing features keep working.
    },
    [flags],
  );

  return (
    <FeatureFlagsContext.Provider value={{ flags, loaded, refresh: refreshFeatureFlags, isEnabled }}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

export const useFeatureFlags = () => useContext(FeatureFlagsContext);

export const useFeatureFlag = (key) => {
  const { isEnabled } = useFeatureFlags();
  return isEnabled(key);
};
