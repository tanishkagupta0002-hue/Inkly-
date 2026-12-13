import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const StoriesContext = createContext(null);

// Loads published stories for everyone, and the signed-in writer's own stories (including drafts).
export function StoriesProvider({ children }) {
  const { user } = useAuth();
  const [published, setPublished] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setError('');
    try {
      const pub = await api('/articles');
      setPublished(pub.articles);
      if (user && !user.isGuest) {
        const own = await api('/me/articles');
        setMine(own.articles);
      } else {
        setMine([]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  // Runs on first load and again whenever the signed-in user changes.
  useEffect(() => {
    refresh();
  }, [refresh]);

  const removeStory = useCallback(
    async (id) => {
      await api(`/articles/${id}`, { method: 'DELETE' });
      await refresh();
    },
    [refresh]
  );

  const value = useMemo(
    () => ({
      allArticles: published,
      userStories: mine,
      loading,
      error,
      refresh,
      removeStory,
    }),
    [published, mine, loading, error, refresh, removeStory]
  );

  return <StoriesContext.Provider value={value}>{children}</StoriesContext.Provider>;
}

export function useStories() {
  const context = useContext(StoriesContext);
  if (!context) throw new Error('useStories must be used inside <StoriesProvider>');
  return context;
}
