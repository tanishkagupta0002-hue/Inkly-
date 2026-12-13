import { createContext, useCallback, useContext, useMemo } from 'react';
import useLocalStorage from '../hooks/useLocalStorage.js';
import { api } from '../api.js';

const SESSION_KEY = 'inkly-session';
const AuthContext = createContext(null);

// The session is kept in localStorage.
// Signed-in users have a token that the server checks. Guests have no token: they can read stories but not write.
export function AuthProvider({ children }) {
  const [session, setSession] = useLocalStorage(SESSION_KEY, null);

  const login = useCallback(
    async ({ name, email, password }) => {
      const data = await api('/auth/login', { method: 'POST', body: { name, email, password } });
      const next = { token: data.token, user: data.user };
      // Written straight away (not in an effect) so the very next API call already has the token.
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setSession(next);
      return data.user;
    },
    [setSession]
  );

  const loginAsGuest = useCallback(() => {
    const next = { token: null, user: { id: null, name: 'Guest', email: '', role: 'guest', isGuest: true } };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, [setSession]);

  const logout = useCallback(async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {
      /* guests and expired sessions have nothing to log out of on the server */
    }
    window.localStorage.removeItem(SESSION_KEY);
    setSession(null);
  }, [setSession]);

  const value = useMemo(
    () => ({
      user: session?.user ?? null,
      isAuthenticated: Boolean(session?.user),
      isGuest: Boolean(session?.user?.isGuest),
      login,
      loginAsGuest,
      logout,
    }),
    [session, login, loginAsGuest, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
