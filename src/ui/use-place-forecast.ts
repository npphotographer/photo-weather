import { useCallback, useEffect, useState } from 'react';

import { getForecast } from '@/lib/forecast';
import { loadLocations } from '@/lib/storage';
import type { Forecast, SavedLocation } from '@/lib/types';

import type { ForecastViewProps } from './forecast-view';

/** Forecast for one place from My places. */
export function usePlaceForecast(id: string): Omit<ForecastViewProps, 'kind'> {
  const [place, setPlace] = useState<SavedLocation | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(
    async (force: boolean) => {
      setLoading(true);
      const p = (await loadLocations()).find((l) => l.id === id) ?? null;
      setPlace(p);
      if (!p) {
        setNote('This place is no longer in My locations.');
        setLoading(false);
        return;
      }
      try {
        const r = await getForecast(p, { force });
        setForecast(r.forecast);
        setNote(r.stale ? "Couldn't update the forecast, showing the saved one." : null);
      } catch (e) {
        setNote(`Couldn't load the forecast (${(e as Error).message}). Pull down to try again.`);
      }
      setLoading(false);
    },
    [id],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  return { place, forecast, loading, note, refresh: () => load(true) };
}
