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
  /** Snow in the hour, cm (0 if the provider has none). */
  snowfall?: number;
  /** Wind at 10 m, mph. */
  windSpeed: number;
  windGust: number;
  /** Visibility in metres (null if the provider has none). */
  visibility: number | null;
  /** Air temperature, °C. */
  temperature: number;
  /** Feels-like temperature, °C (null if the provider has none). */
  apparentTemperature?: number | null;
  /** Dew point, °C, used to estimate the height of low cloud and to tell mist from haze. */
  dewPoint?: number | null;
  /** Relative humidity, percent. */
  humidity?: number | null;
  /**
   * Mean sunlight on a flat surface over THIS hour (time to time + 1h), W/m².
   * Providers that report the preceding hour must shift it into this shape.
   */
  shortwave?: number | null;
  /** Mean direct (unscattered) sunlight on a flat surface over this hour, W/m². */
  direct?: number | null;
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

export interface SavedLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  createdAt: number;
  /** No longer used (the top-three favourites were dropped 2026-12-10); left so old saved lists still load. */
  favourite?: boolean;
}
