import { useEffect, useRef, useState } from 'react';

import { searchPlaces, type Place } from '@/lib/geocode';

/** Place search as you type (UK places and postcodes, then the rest of the world). */
export function usePlaceSearch(q: string) {
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    ctrl.current?.abort();
    if (q.trim().length < 2) {
      setResults([]);
      setBusy(false);
      setError(null);
      return;
    }
    setBusy(true);
    const timer = setTimeout(() => {
      const c = new AbortController();
      ctrl.current = c;
      searchPlaces(q, c.signal)
        .then((r) => {
          if (c.signal.aborted) return;
          setResults(r);
          setError(null);
          setBusy(false);
        })
        .catch(() => {
          if (c.signal.aborted) return;
          setResults([]);
          setError("Couldn't search just now. Check your connection and try again.");
          setBusy(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  return { results, busy, error };
}

