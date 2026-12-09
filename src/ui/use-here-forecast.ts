import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

import { getForecast } from '@/lib/forecast';
import { currentPosition, LocationOffError, placeName } from '@/lib/here';
import type { Forecast, SavedLocation } from '@/lib/types';

const LAST_KEY = 'pw.here.v1';
/** Used only when the location has never been available. */
const FALLBACK: SavedLocation = { id: 'here', name: 'London', latitude: 51.5072, longitude: -0.1276, createdAt: 0 };

export interface HereForecast {
  place: SavedLocation | null;
  forecast: Forecast | null;
  loading: boolean;
  /** A short message to show above the forecast, e.g. why it is not the current location. */
  note: string | null;
  refresh: () => void;
}

/** Opens at the current location (agreed), falling back to the last known one. */
export function useHereForecast(): HereForecast {
  const [place, setPlace] = useState<SavedLocation | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async (force: boolean) => {
    setLoading(true);
    let here: SavedLocation;
    let msg: string | null = null;
    try {
      const pos = await currentPosition();
      const name = await placeName(pos.latitude, pos.longitude);
      here = { id: 'here', name, ...pos, createdAt: Date.now() };
      AsyncStorage.setItem(LAST_KEY, JSON.stringify(here));
    } catch (e) {
      const raw = await AsyncStorage.getItem(LAST_KEY);
      here = raw ? (JSON.parse(raw) as SavedLocation) : FALLBACK;
      msg =
        e instanceof LocationOffError
          ? `Location is off, so this is ${raw ? 'your last known location' : 'London'}. Allow location to see where you are.`
          : `Couldn't find your location, so this is ${raw ? 'your last known location' : 'London'}.`;
    }
    setPlace(here);
    try {
      const r = await getForecast(here, { force });
      setForecast(r.forecast);
      if (r.stale) msg = `Couldn't update the forecast, showing the saved one. ${msg ?? ''}`.trim();
    } catch (e) {
      msg = `Couldn't load the forecast (${(e as Error).message}). Pull down to try again.`;
    }
    setNote(msg);
    setLoading(false);
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  return { place, forecast, loading, note, refresh: () => load(true) };
}
