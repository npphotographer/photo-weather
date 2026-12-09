import { useCallback, useEffect, useMemo, useState } from 'react';

import { getForecast } from '@/lib/forecast';
import type { Forecast, SavedLocation } from '@/lib/types';

import type { ForecastViewProps } from './forecast-view';

/** Forecast for a place found with the welcome page's search (not saved to My places). */
export function useSpotForecast(name: string, latitude: number, longitude: number): Omit<ForecastViewProps, 'kind'> {
  const place = useMemo<SavedLocation>(
    () => ({ id: `spot:${latitude},${longitude}`, name, latitude, longitude, createdAt: 0 }),
    [name, latitude, longitude],
  );
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(
    async (force: boolean) => {
      setLoading(true);
      try {
        const r = await getForecast(place, { force });
        setForecast(r.forecast);
        setNote(r.stale ? "Couldn't update the forecast, showing the saved one." : null);
      } catch (e) {
        setNote(`Couldn't load the forecast (${(e as Error).message}). Pull down to try again.`);
      }
      setLoading(false);
    },
    [place],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  return { place, forecast, loading, note, refresh: () => load(true) };
}
