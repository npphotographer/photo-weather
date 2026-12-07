import { useCallback, useEffect, useMemo, useState } from 'react';

import { getForecast } from '@/lib/forecast';
import { scoreForecast, type HourScore } from '@/lib/score';
import type { Forecast, LightGoal, SavedLocation } from '@/lib/types';

export function useForecast(loc: SavedLocation | null, goal?: LightGoal) {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (force = false) => {
      if (!loc) return;
      setLoading(true);
      try {
        const r = await getForecast(loc, { force });
        setForecast(r.forecast);
        setError(r.stale ? `Showing saved forecast: ${r.error}` : null);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [loc],
  );

  useEffect(() => {
    load();
  }, [load]);

  const scores: HourScore[] = useMemo(() => {
    if (!forecast || !loc) return [];
    return scoreForecast(forecast.hours, goal ?? loc.goal, loc.latitude, loc.longitude);
  }, [forecast, loc, goal]);

  return { forecast, scores, loading, error, refresh: () => load(true) };
}
