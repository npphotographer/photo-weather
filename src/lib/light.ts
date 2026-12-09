import { sunPosition } from './sun';
import type { HourlyPoint } from './types';

/**
 * Brightness and sunshine for one hour, measured against what a cloudless sky
 * would give at that place and time. That makes "bright" mean bright for the
 * time of year and day, as agreed, rather than a fixed number of W/m².
 */

const HOUR = 3600_000;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));

/** Clear-sky sunlight on a flat surface (W/m²) for a sun this high, in degrees. Meinel model with Kasten-Young air mass. */
export function clearSky(altitude: number): { global: number; direct: number } {
  if (altitude <= 0) return { global: 0, direct: 0 };
  const sinA = Math.sin((altitude * Math.PI) / 180);
  const airMass = 1 / (sinA + 0.50572 * Math.pow(altitude + 6.07995, -1.6364));
  const normal = 1353 * Math.pow(0.7, Math.pow(airMass, 0.678));
  const direct = normal * sinA;
  return { global: direct * 1.1, direct };
}

/** Mean clear-sky sunlight across the hour starting at `time`. */
export function clearSkyHour(time: number, lat: number, lon: number): { global: number; direct: number } {
  let g = 0;
  let d = 0;
  for (const m of [7.5, 22.5, 37.5, 52.5]) {
    const c = clearSky(sunPosition(time + (m / 60) * HOUR, lat, lon).altitude);
    g += c.global / 4;
    d += c.direct / 4;
  }
  return { global: g, direct: d };
}

/** How likely the sun is to get through, 0–1, from the three cloud layers. */
export function sunChanceFromCloud(p: HourlyPoint): number {
  return (1 - p.cloudLow / 100) * (1 - (0.6 * p.cloudMid) / 100) * (1 - (0.25 * p.cloudHigh) / 100);
}

/** How bright the sky is, 0–1, from the three cloud layers (used when the sun is too low to measure). */
function brightnessFromCloud(p: HourlyPoint): number {
  const opacity = 1 - (1 - (0.9 * p.cloudLow) / 100) * (1 - (0.6 * p.cloudMid) / 100) * (1 - (0.2 * p.cloudHigh) / 100);
  return clamp(1 - 0.75 * opacity);
}

export interface Light {
  /** Daylight compared with a cloudless sky, 0–1. 1 = full sun, ~0.75 bright overcast, ~0.5 dull, ~0.25 gloomy. */
  brightness: number;
  /** Share of the hour the sun is out, 0–1 (1 = clear and consistent). */
  sunshine: number;
  /** True when the radiation forecast was used; false when estimated from cloud alone (low sun, or missing data). */
  measured: boolean;
}

export function hourLight(p: HourlyPoint, lat: number, lon: number): Light {
  const clear = clearSkyHour(p.time, lat, lon);
  // Below ~50 W/m² of clear-sky light the sun is so low that the ratios are noise.
  if (clear.global > 50 && p.shortwave != null && p.direct != null) {
    return {
      brightness: clamp(p.shortwave / clear.global),
      sunshine: clamp(p.direct / clear.direct / 0.85),
      measured: true,
    };
  }
  return { brightness: brightnessFromCloud(p), sunshine: sunChanceFromCloud(p), measured: false };
}

export type BrightnessWord = 'Sunny' | 'Sunny spells' | 'Bright overcast' | 'Dull overcast' | 'Gloomy';

export function brightnessWord(l: Light): BrightnessWord {
  if (l.sunshine >= 0.6) return 'Sunny';
  if (l.sunshine >= 0.25) return 'Sunny spells';
  if (l.brightness >= 0.6) return 'Bright overcast';
  if (l.brightness >= 0.4) return 'Dull overcast';
  return 'Gloomy';
}
