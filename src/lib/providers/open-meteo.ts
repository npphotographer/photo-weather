import type { Forecast, HourlyPoint } from '../types';
import type { WeatherProvider } from './provider';

/**
 * Open-Meteo forecast API.
 *
 * Licensing: data is CC BY 4.0 and must carry the credit below. We ask only for
 * DWD ICON and ECMWF IFS models, which are CC BY 4.0. We deliberately do NOT use
 * "best_match" or the UK Met Office models through Open-Meteo, because Met Office
 * data there is CC BY-SA (share-alike). Met Office data, if wanted, comes through
 * its own licensed provider instead.
 *
 * The free API is for non-commercial use only. A paid release needs a paid plan
 * and an API key (set OPEN_METEO_API_KEY / customer endpoint at that point).
 */

/** In order of preference: ICON for the first week (finer grid), ECMWF out to 15 days. */
export const OPEN_METEO_MODELS = ['icon_seamless', 'ecmwf_ifs'] as const;
export const FORECAST_DAYS = 15;

const VARIABLES = [
  'cloud_cover',
  'cloud_cover_low',
  'cloud_cover_mid',
  'cloud_cover_high',
  'precipitation_probability',
  'precipitation',
  'wind_speed_10m',
  'wind_gusts_10m',
  'visibility',
  'temperature_2m',
  'apparent_temperature',
  'dew_point_2m',
  'relative_humidity_2m',
  'snowfall',
  'shortwave_radiation',
  'direct_radiation',
] as const;

type Variable = (typeof VARIABLES)[number];

export function buildOpenMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    hourly: VARIABLES.join(','),
    models: OPEN_METEO_MODELS.join(','),
    forecast_days: String(FORECAST_DAYS),
    wind_speed_unit: 'mph',
    timeformat: 'unixtime',
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

interface OpenMeteoResponse {
  latitude: number;
  longitude: number;
  timezone: string;
  hourly: Record<string, (number | null)[]> & { time: number[] };
}

/** Picks the first non-null value across models, in preference order. */
function pick(hourly: OpenMeteoResponse['hourly'], variable: Variable, i: number): number | null {
  for (const model of OPEN_METEO_MODELS) {
    const v = hourly[`${variable}_${model}`]?.[i];
    if (v !== null && v !== undefined) return v;
  }
  const plain = hourly[variable]?.[i];
  return plain === null || plain === undefined ? null : plain;
}

export function parseOpenMeteo(json: OpenMeteoResponse, fetchedAt = Date.now()): Forecast {
  const { hourly } = json;
  const hours: HourlyPoint[] = [];
  hourly.time.forEach((t, i) => {
    const low = pick(hourly, 'cloud_cover_low', i);
    const mid = pick(hourly, 'cloud_cover_mid', i);
    const high = pick(hourly, 'cloud_cover_high', i);
    // An hour without cloud data is useless for scoring; skip it.
    if (low === null || mid === null || high === null) return;
    const total = pick(hourly, 'cloud_cover', i) ?? Math.max(low, mid, high);
    hours.push({
      time: t * 1000,
      cloudLow: low,
      cloudMid: mid,
      cloudHigh: high,
      cloudTotal: total,
      precipProbability: pick(hourly, 'precipitation_probability', i),
      precipitation: pick(hourly, 'precipitation', i) ?? 0,
      windSpeed: pick(hourly, 'wind_speed_10m', i) ?? 0,
      windGust: pick(hourly, 'wind_gusts_10m', i) ?? pick(hourly, 'wind_speed_10m', i) ?? 0,
      visibility: pick(hourly, 'visibility', i),
      temperature: pick(hourly, 'temperature_2m', i) ?? 0,
      apparentTemperature: pick(hourly, 'apparent_temperature', i),
      dewPoint: pick(hourly, 'dew_point_2m', i),
      humidity: pick(hourly, 'relative_humidity_2m', i),
      snowfall: pick(hourly, 'snowfall', i) ?? 0,
      // Open-Meteo radiation is the mean over the PRECEDING hour, so the value
      // stamped at the next hour describes this one.
      shortwave: i + 1 < hourly.time.length ? pick(hourly, 'shortwave_radiation', i + 1) : null,
      direct: i + 1 < hourly.time.length ? pick(hourly, 'direct_radiation', i + 1) : null,
    });
  });
  return {
    providerId: 'open-meteo',
    latitude: json.latitude,
    longitude: json.longitude,
    timezone: json.timezone,
    fetchedAt,
    hours,
  };
}

export const openMeteo: WeatherProvider = {
  id: 'open-meteo',
  name: 'Open-Meteo (DWD ICON and ECMWF models)',
  attribution: { text: 'Weather data by Open-Meteo.com', url: 'https://open-meteo.com/' },
  licence: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  isAvailable: () => true,
  async fetchForecast(latitude, longitude, signal) {
    const res = await fetch(buildOpenMeteoUrl(latitude, longitude), { signal });
    if (!res.ok) throw new Error(`Open-Meteo returned ${res.status}`);
    return parseOpenMeteo((await res.json()) as OpenMeteoResponse);
  },
};
