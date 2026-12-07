/** One hour of forecast, in the same shape whichever provider it came from. */
export interface HourlyPoint {
  /** Start of the hour, milliseconds since epoch (UTC). */
  time: number;
  /** Cloud cover, percent 0–100. */
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  cloudTotal: number;
  /** Chance of precipitation, percent 0–100 (null if the provider has none). */
  precipProbability: number | null;
  /** Precipitation in the hour, mm. */
  precipitation: number;
  /** Wind at 10 m, mph. */
  windSpeed: number;
  windGust: number;
  /** Visibility in metres (null if the provider has none). */
  visibility: number | null;
  /** Air temperature, °C. */
  temperature: number;
}

export interface Forecast {
  providerId: string;
  latitude: number;
  longitude: number;
  /** IANA time zone of the location, e.g. Europe/London. */
  timezone: string;
  fetchedAt: number;
  hours: HourlyPoint[];
}

/** The kind of light the photographer wants at a location. */
export type LightGoal = 'direct-sun' | 'soft' | 'dramatic' | 'twilight';

export const LIGHT_GOALS: { id: LightGoal; label: string; description: string }[] = [
  { id: 'direct-sun', label: 'Direct sun', description: 'Clear or mostly clear sky, sun not blocked' },
  { id: 'soft', label: 'Soft light', description: 'Even, bright overcast with no harsh shadows' },
  { id: 'dramatic', label: 'Dramatic sky', description: 'Broken or high cloud, clearing showers, colour at sunrise and sunset' },
  { id: 'twilight', label: 'Twilight', description: 'A dry, mostly clear blue-hour sky' },
];

export interface SavedLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  goal: LightGoal;
  createdAt: number;
}
