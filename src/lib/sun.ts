import * as SunCalc from 'suncalc';

/** Sun angles (degrees) that bound each light phase. */
export const BLUE_HOUR_LOW = -6;
export const BLUE_HOUR_HIGH = -4;
export const GOLDEN_HOUR_HIGH = 6;

SunCalc.addTime(BLUE_HOUR_HIGH, 'blueHourMorningEnd', 'blueHourEveningStart');

export type LightPhase = 'night' | 'blue' | 'golden' | 'day';

export interface SunPosition {
  /** Degrees above the horizon (negative below). */
  altitude: number;
  /** Compass bearing in degrees, 0 = north, 90 = east. */
  azimuth: number;
}

export function sunPosition(time: number, lat: number, lon: number): SunPosition {
  // SunCalc 2.x returns degrees, azimuth clockwise from north.
  const p = SunCalc.getPosition(new Date(time), lat, lon);
  return { altitude: p.altitude, azimuth: p.azimuth };
}

export function lightPhase(altitude: number): LightPhase {
  if (altitude < BLUE_HOUR_LOW) return 'night';
  if (altitude < BLUE_HOUR_HIGH) return 'blue';
  if (altitude < GOLDEN_HOUR_HIGH) return 'golden';
  return 'day';
}

type T = Date | null;
export interface DayLight {
  sunrise: T;
  sunset: T;
  morningBlue: [T, T];
  morningGolden: [T, T];
  eveningGolden: [T, T];
  eveningBlue: [T, T];
}

/** Light times for the day containing `time`. A time is null when it does not happen (near the poles). */
export function dayLight(time: number, lat: number, lon: number): DayLight {
  const t = SunCalc.getTimes(new Date(time), lat, lon) as SunCalc.SunTimes &
    Record<'blueHourMorningEnd' | 'blueHourEveningStart', T>;
  return {
    sunrise: t.sunrise,
    sunset: t.sunset,
    morningBlue: [t.dawn, t.blueHourMorningEnd],
    morningGolden: [t.blueHourMorningEnd, t.goldenHourEnd],
    eveningGolden: [t.goldenHour, t.blueHourEveningStart],
    eveningBlue: [t.blueHourEveningStart, t.dusk],
  };
}

export function compassPoint(bearing: number): string {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(bearing / 45) % 8];
}
