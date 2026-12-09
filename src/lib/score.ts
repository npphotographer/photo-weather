import { hourLight, type Light } from './light';
import { sunPosition } from './sun';
import type { HourlyPoint } from './types';

/**
 * The photography score: one number out of 10 for each hour, from Cloud,
 * Brightness, Rain and Sun (agreed 2026-12-08). One fixed idea of good light:
 *  - clear, consistent sun is best;
 *  - bright overcast is good (fine outside, great inside);
 *  - sun that goes in and out scores above overcast, below steady sun;
 *  - dull and gloomy light, and rain, pull the score down.
 * Bands: 7–10 green, 4–6 amber, 0–3 red. Thresholds will be tuned on real shoots.
 */

const HOUR = 3600_000;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** The one thing shown on an hour's header: what lowers the score most, or what makes it good. */
export type MainFactor = 'sun' | 'bright' | 'cloud' | 'dull' | 'rain' | 'twilight' | 'night';

export type Band = 'good' | 'fair' | 'poor';
export type Word = 'Excellent' | 'Good' | 'Fair' | 'Poor';

export interface HourScore {
  time: number;
  score: number;
  main: MainFactor;
  light: Light;
  /** Sun height (degrees) and bearing (degrees from north) at the middle of the hour. */
  sunAltitude: number;
  sunAzimuth: number;
  point: HourlyPoint;
}

export function band(score: number): Band {
  if (score >= 7) return 'good';
  if (score >= 4) return 'fair';
  return 'poor';
}

export function word(score: number): Word {
  if (score >= 9) return 'Excellent';
  if (score >= 7) return 'Good';
  if (score >= 4) return 'Fair';
  return 'Poor';
}

export type RainIntensity = 'light' | 'moderate' | 'heavy';

/** Met Office style rain rates, mm per hour. */
export function rainIntensity(mm: number): RainIntensity | null {
  if (mm >= 4) return 'heavy';
  if (mm >= 1) return 'moderate';
  if (mm >= 0.1) return 'light';
  return null;
}

export function rainChance(p: HourlyPoint): number {
  return p.precipProbability ?? (p.precipitation >= 0.1 ? 70 : 5);
}

/** An hour counts as wet when rain is forecast in it or is more likely than not. */
export function isWet(p: HourlyPoint): boolean {
  return p.precipitation >= 0.1 || rainChance(p) >= 50;
}

/** 0–1: how much of the light survives the rain risk. */
export function rainFactor(p: HourlyPoint): number {
  const chance = rainChance(p);
  const intensity = rainIntensity(p.precipitation);
  if (intensity) {
    const keep = { light: 0.4, moderate: 0.2, heavy: 0.05 }[intensity];
    return 1 - (Math.max(chance, 50) / 100) * (1 - keep);
  }
  return 1 - (Math.max(0, chance - 20) / 100) * 0.7;
}

/** 0–1 quality of the light, from brightness and how steady the sun is. */
export function lightQuality(l: Light): number {
  // Overcast: 0.15 when gloomy up to 0.8 (score 8) when bright.
  const overcast = clamp(0.15 + ((l.brightness - 0.15) * 0.65) / 0.6, 0.15, 0.8);
  const s = l.sunshine;
  if (s >= 0.75) return lerp(0.94, 1, (s - 0.75) / 0.25);
  if (s <= 0.15) return overcast;
  // Broken sun (in and out) scores above overcast and below steady sun (Neil, 2026-12-09).
  return lerp(0.851, 0.94, (s - 0.15) / 0.6);
}

/** Around sunrise, sunset and at night, brightness can't be judged: a clear sky is what matters. */
function twilightQuality(p: HourlyPoint): number {
  return (1 - (0.7 * p.cloudLow) / 100) * (1 - (0.3 * p.cloudMid) / 100);
}

export function scoreHour(p: HourlyPoint, lat: number, lon: number): HourScore {
  const mid = sunPosition(p.time + HOUR / 2, lat, lon);
  const light = hourLight(p, lat, lon);
  const twilight = mid.altitude < 2;
  const night = mid.altitude < -6;
  const q = twilight ? twilightQuality(p) : lightQuality(light);
  const r = rainFactor(p);
  const score = Math.round(clamp(q * r) * 10);

  const rainLoss = q * (1 - r);
  const lightLoss = 1 - q;
  let main: MainFactor;
  // A wet hour always shows rain: it is the fact that matters most.
  if (isWet(p) || (rainLoss > 0.1 && rainLoss >= lightLoss)) main = 'rain';
  else if (twilight) main = lightLoss > 0.3 ? 'cloud' : night ? 'night' : 'twilight';
  else if (lightLoss <= 0.15) main = light.sunshine >= 0.5 ? 'sun' : 'bright';
  else if (light.sunshine > 0.15) main = 'cloud';
  else main = light.brightness >= 0.6 ? 'bright' : 'dull';

  return { time: p.time, score, main, light, sunAltitude: mid.altitude, sunAzimuth: mid.azimuth, point: p };
}

/** True when any part of the hour is between the start of morning blue hour and the end of evening blue hour. */
export function isPhotoHour(time: number, lat: number, lon: number): boolean {
  const a = sunPosition(time, lat, lon).altitude;
  const b = sunPosition(time + HOUR, lat, lon).altitude;
  return Math.max(a, b) >= -6;
}

/** The day's score is its best hour, so the strip shows where the good light is. */
export function dayScore(hours: HourScore[]): number | null {
  return hours.length ? Math.max(...hours.map((h) => h.score)) : null;
}

/* ---------------- Drone ---------------- */

/** Neil's wording (2026-12-09). Show it wherever the drone light appears. */
export const DRONE_DISCLAIMER =
  "Drone score for guidance only. Always check the CAA website and your drone's manual for advice about flying safely in poor weather conditions.";

export type DroneLevel = 'green' | 'orange' | 'red';
export interface DroneVerdict {
  level: DroneLevel;
  /** Main reason for an orange or red light, e.g. "Gusts". Null when green. */
  reason: string | null;
}

/** Rough height of the base of low cloud, metres: 125 m per degree of dew-point spread. */
export function cloudBase(p: HourlyPoint): number | null {
  if (p.dewPoint == null) return null;
  return Math.max(0, 125 * (p.temperature - p.dewPoint));
}

const RANK: Record<DroneLevel, number> = { green: 0, orange: 1, red: 2 };

/**
 * Drone light, safety only (Neil's limits for a DJI Mini class drone):
 * gusts green up to 12 mph, orange 13–20, red 21+; rain likely red, a small chance orange;
 * visibility matters most for keeping the drone in sight; low cloud; cold batteries.
 * Always shown with a reminder to follow the maker's and the CAA's guidance.
 */
export function droneVerdict(p: HourlyPoint): DroneVerdict {
  const checks: { level: DroneLevel; reason: string }[] = [];
  const snow = (p.snowfall ?? 0) > 0;
  const chance = rainChance(p);
  if (isWet(p) || chance >= 60) checks.push({ level: 'red', reason: snow ? 'Snow' : 'Rain' });
  else if (chance >= 25 || p.precipitation > 0) checks.push({ level: 'orange', reason: snow ? 'Snow' : 'Rain' });

  const gust = Math.round(p.windGust);
  if (gust >= 21) checks.push({ level: 'red', reason: 'Gusts' });
  else if (gust >= 13) checks.push({ level: 'orange', reason: 'Gusts' });

  if (p.visibility != null) {
    if (p.visibility < 1000) checks.push({ level: 'red', reason: 'Poor visibility' });
    else if (p.visibility < 3000) checks.push({ level: 'orange', reason: 'Poor visibility' });
  }

  const base = cloudBase(p);
  if (p.cloudLow >= 50 && base != null) {
    if (base < 150) checks.push({ level: 'red', reason: 'Low cloud' });
    else if (base < 300) checks.push({ level: 'orange', reason: 'Low cloud' });
  }

  if (p.temperature < -10) checks.push({ level: 'red', reason: 'Too cold' });
  else if (p.temperature > 40) checks.push({ level: 'red', reason: 'Too hot' });
  else if (p.temperature < 0) checks.push({ level: 'orange', reason: 'Cold batteries' });

  let worst: DroneVerdict = { level: 'green', reason: null };
  for (const c of checks) if (RANK[c.level] > RANK[worst.level]) worst = c;
  return worst;
}
