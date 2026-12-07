import type { WeatherProvider } from './provider';

/**
 * Met Office Weather DataHub (site-specific forecasts).
 *
 * Placeholder so the data layer is ready for it. Commercial use is allowed under
 * the DataHub licence; the app must show "Powered by Met Office data".
 * Free plan: 360 calls/day (Global spot). Paid plans from £9/month.
 *
 * To switch it on: add an API key, implement fetchForecast by mapping the
 * hourly spot forecast to HourlyPoint, and register it in providers/index.ts.
 * Check which cloud fields the spot forecast offers before relying on it: the
 * score needs low, mid and high cloud, so it may be best used alongside
 * Open-Meteo rather than instead of it.
 */
export const metOffice: WeatherProvider = {
  id: 'met-office',
  name: 'Met Office Weather DataHub',
  attribution: { text: 'Powered by Met Office data', url: 'https://www.metoffice.gov.uk/' },
  licence: {
    name: 'Met Office Weather DataHub licence',
    url: 'https://datahub.metoffice.gov.uk/support/faqs',
  },
  isAvailable: () => false,
  async fetchForecast() {
    throw new Error('Met Office DataHub is not set up yet');
  },
};
