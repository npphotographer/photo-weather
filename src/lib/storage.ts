import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Forecast, SavedLocation } from './types';

const LOCATIONS_KEY = 'pw.locations.v1';
const FORECAST_PREFIX = 'pw.forecast.v1.';

export async function loadLocations(): Promise<SavedLocation[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCATIONS_KEY);
    return raw ? (JSON.parse(raw) as SavedLocation[]) : [];
  } catch {
    return [];
  }
}

export async function saveLocations(list: SavedLocation[]): Promise<void> {
  await AsyncStorage.setItem(LOCATIONS_KEY, JSON.stringify(list));
}

export async function upsertLocation(loc: SavedLocation): Promise<void> {
  const list = await loadLocations();
  const i = list.findIndex((l) => l.id === loc.id);
  if (i >= 0) list[i] = loc;
  else list.push(loc);
  await saveLocations(list);
}

export async function removeLocation(id: string): Promise<void> {
  await saveLocations((await loadLocations()).filter((l) => l.id !== id));
  await AsyncStorage.removeItem(FORECAST_PREFIX + id);
}

export async function loadCachedForecast(id: string): Promise<Forecast | null> {
  try {
    const raw = await AsyncStorage.getItem(FORECAST_PREFIX + id);
    return raw ? (JSON.parse(raw) as Forecast) : null;
  } catch {
    return null;
  }
}

export async function saveCachedForecast(id: string, f: Forecast): Promise<void> {
  await AsyncStorage.setItem(FORECAST_PREFIX + id, JSON.stringify(f));
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
