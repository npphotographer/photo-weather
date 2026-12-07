import { metOffice } from './met-office';
import { openMeteo } from './open-meteo';
import type { WeatherProvider } from './provider';

/** Every provider the app knows about, in order of preference. */
export const ALL_PROVIDERS: WeatherProvider[] = [openMeteo, metOffice];

export function activeProvider(): WeatherProvider {
  const p = ALL_PROVIDERS.find((provider) => provider.isAvailable());
  if (!p) throw new Error('No weather provider is available');
  return p;
}

export type { WeatherProvider };
