import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import api from '../api/client';

export const TOKEN_KEY = 'tomato_token';
export const USER_KEY = 'tomato_user';

export const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  // Only block the UI with a loader when there is a token worth verifying.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_KEY)));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  const persistSession = useCallback((nextToken, nextUser) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_KEY, nextToken);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
    if (nextUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    } else {
      localStorage.removeItem(USER_KEY);
    }
    setToken(nextToken || null);
    setUser(nextUser || null);
    setLoading(false);
  }, []);

  // Hydrate an existing session from the backend on first mount.
  useEffect(() => {
    let active = true;
    const storedToken = localStorage.getItem(TOKEN_KEY);

    if (!storedToken) {
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    api
      .get('/api/auth/me')
      .then(({ data }) => {
        if (active) persistSession(storedToken, data);
      })
      .catch(() => {
        if (active) clearSession();
      });

    return () => {
      active = false;
    };
  }, [clearSession, persistSession]);

  // The axios interceptor also emits this when it sees a 401.
  useEffect(() => {
    window.addEventListener('auth:logout', clearSession);
    return () => window.removeEventListener('auth:logout', clearSession);
  }, [clearSession]);

  const login = useCallback(
    async (email, password, remember = false) => {
      const { data } = await api.post('/api/auth/login', { email, password, remember });
      persistSession(data.access_token, data.user);
      return data;
    },
    [persistSession],
  );

  // Registration returns a UserOut but no token; callers log in afterwards.
  const register = useCallback(async (payload) => {
    const { data } = await api.post('/api/auth/register', payload);
    return data;
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const updateProfile = useCallback(
    async (payload) => {
      const { data } = await api.put('/api/auth/profile', payload);
      const currentToken = localStorage.getItem(TOKEN_KEY) || token;
      persistSession(currentToken, data);
      return data;
    },
    [persistSession, token],
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      updateProfile,
      isAuthenticated: Boolean(token && user),
    }),
    [user, token, loading, login, register, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}

export default AuthContext;
