import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import api from '@/lib/api';

/**
 * One source of truth for "who is signed in".
 *
 * Before Stage 9 only the protected route knew the user, so public pages (home,
 * search, listing detail) always showed "Sign in" even for a signed-in visitor.
 * The home page is public now, so this provider keeps every screen in step.
 */
const AuthContext = createContext({
  user: null,
  status: 'loading',
  setUser: () => {},
  refresh: async () => {},
});

// The API returns `id`; many screens also read `_id`. Keep both in sync.
const withIds = (user) => {
  if (!user) return null;
  const id = user.id ?? user._id ?? null;
  return { ...user, id, _id: user._id ?? id };
};

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, status: 'loading' });

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me', { timeout: 8000 });
      const nextUser = withIds(data?.user);
      setState({ user: nextUser, status: 'ready' });
      return nextUser;
    } catch (error) {
      setState({
        user: null,
        status: error.response?.status === 401 ? 'ready' : 'error',
      });
      return null;
    }
  }, []);

  const setUser = useCallback((next) => {
    setState({ user: withIds(next), status: 'ready' });
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <AuthContext.Provider value={{ ...state, setUser, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
