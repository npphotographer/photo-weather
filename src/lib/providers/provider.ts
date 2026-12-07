import type { Forecast } from '../types';

/**
 * A source of forecast data. Every provider returns the same Forecast shape,
 * so sources can be swapped or added (for example Met Office Weather DataHub)
 * without touching scoring or screens.
 */
export interface WeatherProvider {
  id: string;
  name: string;
  /** Credit line that must be shown wherever this provider's data appears. */
  attribution: { text: string; url: string };
  /** Licence of the data, for the Data credits screen. */
  licence: { name: string; url: string };
  /** False when the provider needs setup (e.g. an API key) that is missing. */
  isAvailable(): boolean;
  fetchForecast(latitude: number, longitude: number, signal?: AbortSignal): Promise<Forecast>;
}
