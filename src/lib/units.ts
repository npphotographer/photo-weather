/** Display units (Settings). Forecast data stays in °C and mph; only the text changes. */
export type TempUnit = '°C' | '°F';
export type WindUnit = 'mph' | 'km/h' | 'm/s';

export interface Units {
  temp: TempUnit;
  wind: WindUnit;
}

/** Agreed default for a UK photographer. */
export const DEFAULT_UNITS: Units = { temp: '°C', wind: 'mph' };

export const TEMP_UNITS: TempUnit[] = ['°C', '°F'];
export const WIND_UNITS: WindUnit[] = ['mph', 'km/h', 'm/s'];

/** Whole degrees in the chosen unit, with a degree sign (no letter, as on the mock-ups). */
export function formatTemp(celsius: number, unit: TempUnit = '°C'): string {
  const v = unit === '°F' ? celsius * 1.8 + 32 : celsius;
  return `${Math.round(v) === 0 ? 0 : Math.round(v)}°`;
}

/** A wind speed in the chosen unit, e.g. "15 mph", "24 km/h", "7 m/s". */
export function formatWind(mph: number, unit: WindUnit = 'mph'): string {
  const v = unit === 'km/h' ? mph * 1.609344 : unit === 'm/s' ? mph * 0.44704 : mph;
  return `${Math.round(v)} ${unit}`;
}

export function isUnits(x: unknown): x is Units {
  const u = x as Units;
  return !!u && TEMP_UNITS.includes(u.temp) && WIND_UNITS.includes(u.wind);
}
