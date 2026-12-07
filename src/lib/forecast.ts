import { activeProvider } from './providers';
import { loadCachedForecast, saveCachedForecast } from './storage';
import type { Forecast, SavedLocation } from './types';

/** Forecasts are refreshed at most this often; models update a few times a day. */
export const MAX_AGE_MS = 60 * 60 * 1000;

export async function getForecast(
  loc: SavedLocation,
  opts: { force?: boolean } = {},
): Promise<{ forecast: Forecast; stale: boolean; error?: string }> {
  const cached = await loadCachedForecast(loc.id);
  const fresh =
    cached &&
    Date.now() - cached.fetchedAt < MAX_AGE_MS &&
    Math.abs(cached.latitude - loc.latitude) < 0.1 &&
    Math.abs(cached.longitude - loc.longitude) < 0.1;
  if (fresh && !opts.force) return { forecast: cached, stale: false };
  try {
    const forecast = await activeProvider().fetchForecast(loc.latitude, loc.longitude);
    await saveCachedForecast(loc.id, forecast);
    return { forecast, stale: false };
  } catch (e) {
    if (cached) return { forecast: cached, stale: true, error: (e as Error).message };
    throw e;
  }
}
