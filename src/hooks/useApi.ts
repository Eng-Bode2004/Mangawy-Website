import { useCallback, useEffect, useRef, useState } from 'react';
import { shopApi } from '@/api';

/**
 * Loads shop data from the server, and loads it again after every change made
 * here. `everyMs` also checks for changes made elsewhere (an admin approving
 * the shop, a new order) while the page is visible.
 */
export function useApi<T>(load: () => Promise<T>, deps: unknown[] = [], everyMs = 0) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  const [loading, setLoading] = useState(true);
  const loadRef = useRef(load);
  loadRef.current = load;

  const reload = useCallback(async () => {
    try {
      const v = await loadRef.current();
      setData(v);
      setError(undefined);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void reload();
    return shopApi.subscribe(() => void reload());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (!everyMs) return;
    const id = window.setInterval(() => document.visibilityState === 'visible' && void reload(), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs, reload]);

  return { data, error, loading, reload };
}
