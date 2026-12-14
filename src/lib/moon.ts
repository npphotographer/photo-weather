import * as SunCalc from 'suncalc';

import { formatTime } from './time';

/**
 * The moon, worked out on the device with SunCalc (BSD licence, already used for the sun): no data
 * source needed. Shown as guidance in its own tile at night; it doesn't change the light (Neil, 2026-12-10).
 */

const HOUR = 3600_000;

export type MoonPhase =
  | 'New moon'
  | 'Waxing crescent'
  | 'First quarter'
  | 'Waxing gibbous'
  | 'Full moon'
  | 'Waning gibbous'
  | 'Last quarter'
  | 'Waning crescent';

export function phaseName(phase: number): MoonPhase {
  const names: MoonPhase[] = [
    'New moon',
    'Waxing crescent',
    'First quarter',
    'Waxing gibbous',
    'Full moon',
    'Waning gibbous',
    'Last quarter',
    'Waning crescent',
  ];
  return names[Math.round((((phase % 1) + 1) % 1) * 8) % 8];
}

export interface MoonInfo {
  phase: MoonPhase;
  /** Share of the disc that is lit, 0–1. */
  lit: number;
  /** Growing from new to full (lit on the right, seen from the UK) rather than shrinking. */
  waxing: boolean;
  /** Degrees above the horizon at the middle of the hour. */
  altitude: number;
  /** Next rise or set after the hour, whichever is relevant. */
  next: { kind: 'rises' | 'sets'; time: number } | null;
}

export function moonAt(time: number, lat: number, lon: number): MoonInfo {
  const mid = new Date(time + HOUR / 2);
  const ill = SunCalc.getMoonIllumination(mid);
  const pos = SunCalc.getMoonPosition(mid, lat, lon);
  const up = pos.altitude > 0;
  let next: MoonInfo['next'] = null;
  // Look over the next two days for the next set (if up) or rise (if down).
  for (let d = 0; d < 3 && !next; d++) {
    const t = SunCalc.getMoonTimes(new Date(time + d * 24 * HOUR), lat, lon);
    const when = up ? t.set : t.rise;
    if (when && when.getTime() > mid.getTime()) next = { kind: up ? 'sets' : 'rises', time: when.getTime() };
  }
  return { phase: phaseName(ill.phase), lit: ill.fraction, waxing: ill.phase < 0.5, altitude: pos.altitude, next };
}

/** E.g. "Waning crescent, 18% lit, rises 03:40" or "Full moon, 99% lit, up until 06:10". */
export function moonLine(m: MoonInfo, timeZone: string): string {
  const pct = `${Math.round(m.lit * 100)}% lit`;
  const when = m.next ? formatTime(m.next.time, timeZone) : null;
  const where = m.altitude > 0 ? (when ? `up until ${when}` : 'up all night') : when ? `rises ${when}` : 'below the horizon';
  return `${m.phase}, ${pct}, ${where}`;
}
