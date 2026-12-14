import { hourLight, type Light } from './light';
import { BLUE_HOUR_HIGH, sunPosition } from './sun';
import type { HourlyPoint } from './types';

/**
 * Traffic-light scoring (Neil, 2026-12-10): no numbers, just green, amber or red for each hour,
 * judged as DAY photography (golden hour and daylight) or NIGHT photography (blue hour and
 * darkness). Each hour's light is the worst of its factors: green only when every factor is green.
 * Amber means "some things are fine, others less so: use your judgement".
 *
 *  Day:   Cloud, Sun (bright overcast is amber), Mist and fog, Rain.
 *  Night: Cloud (every layer, high too), Wind, Mist and fog, Rain. The moon is shown as guidance only.
 *
 * Thresholds are a starting point, to be tuned on real shoots.
 */

const HOUR = 3600_000;

export type Band = 'green' | 'amber' | 'red';
export type Mode = 'day' | 'night';
export type FactorKey = 'cloud' | 'sun' | 'mist' | 'rain' | 'wind';
export type Word = 'Good' | 'Fair' | 'Poor';

/** The one thing shown on an hour's header: what holds the light back most, or what makes it good. */
export type MainFactor = 'sun' | 'bright' | 'cloud' | 'dull' | 'rain' | 'mist' | 'wind' | 'twilight' | 'night';

export interface HourScore {
  time: number;
  /** The hour's traffic light. */
  band: Band;
  /** Day photography or night photography, from the sun's height. */
  mode: Mode;
  /** The light for each factor that counts in this mode. */
  factors: Partial<Record<FactorKey, Band>>;
  main: MainFactor;
  light: Light;
  /** Sun height (degrees) and bearing (degrees from north) at the middle of the hour. */
  sunAltitude: number;
  sunAzimuth: number;
  point: HourlyPoint;
}

const RANK: Record<Band, number> = { green: 0, amber: 1, red: 2 };
export const worst = (bands: Band[]): Band => bands.reduce<Band>((a, b) => (RANK[b] > RANK[a] ? b : a), 'green');

export function word(b: Band): Word {
  return b === 'green' ? 'Good' : b === 'amber' ? 'Fair' : 'Poor';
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

/** Day photography is golden hour and daylight; blue hour and darkness are night photography. */
export function modeFor(sunAltitude: number): Mode {
  return sunAltitude >= BLUE_HOUR_HIGH ? 'day' : 'night';
}

/* ---- the factors ---- */

/** Rain: dry under 20% chance; drizzle, light rain or a 20%+ chance is amber; moderate or heavy rain is red. */
export function rainBand(p: HourlyPoint): Band {
  if (p.precipitation >= 1) return 'red';
  if (p.precipitation >= 0.1 || rainChance(p) >= 20) return 'amber';
  return 'green';
}

/** Mist and fog, from visibility: over 5 km clear, 2–5 km light haze or mist, under 2 km heavy mist or fog. */
export function mistBand(p: HourlyPoint): Band | null {
  if (p.visibility == null) return null;
  if (p.visibility < 2000) return 'red';
  if (p.visibility < 5000) return 'amber';
  return 'green';
}

/** Low and mid cloud together, percent. */
const lowMid = (p: HourlyPoint) => 100 * (1 - (1 - p.cloudLow / 100) * (1 - p.cloudMid / 100));

/** Day cloud: none or thin high cloud is green; high cloud or broken low/mid cloud amber; heavy, dull cloud red. */
export function dayCloudBand(p: HourlyPoint, l: Light): Band {
  const lm = lowMid(p);
  if (lm > 75 && l.brightness < 0.6 && l.sunshine < 0.25) return 'red';
  if (lm >= 25 || p.cloudHigh >= 75) return 'amber';
  return 'green';
}

/** Sun: mostly sunny is green; sunny spells or bright overcast amber (Neil: "the next best"); dull or gloomy red. */
export function sunBand(l: Light): Band {
  if (l.sunshine >= 0.6) return 'green';
  if (l.sunshine >= 0.25 || l.brightness >= 0.6) return 'amber';
  return 'red';
}

/** Night cloud: every layer counts, high cloud too. Clear under 10%; thin or patchy up to 60%; heavier is red. */
export function nightCloudBand(p: HourlyPoint): Band {
  const most = Math.max(p.cloudLow, p.cloudMid, p.cloudHigh, p.cloudTotal);
  if (most > 60) return 'red';
  if (most >= 10) return 'amber';
  return 'green';
}

/** Night wind (long exposures on a tripod): calm under 8 mph; breezy to 18 mph; windy 19+ or gusts 30+. */
export function windBand(p: HourlyPoint): Band {
  if (p.windSpeed >= 19 || p.windGust >= 30) return 'red';
  if (p.windSpeed >= 8) return 'amber';
  return 'green';
}

/*
 * Guidance lights (Neil, 2026-12-14: every tile gets a traffic light). These show on the open
 * hour's tiles only and do NOT change the hour's own light, which stays as Neil set it on 2026-12-10.
 */

/** Day wind (handheld or quick tripod work): fine under 15 mph; breezy to 24 or gusts 28+; 25+ or gusts 40+ is red. */
export function dayWindBand(p: HourlyPoint): Band {
  if (p.windSpeed >= 25 || p.windGust >= 40) return 'red';
  if (p.windSpeed >= 15 || p.windGust >= 28) return 'amber';
  return 'green';
}

/**
 * Temperature, from what it feels like (comfort, batteries, condensation, heat haze):
 * 3 to 24 °C green; below 3 or 25 to 29 amber; -5 or colder, or 30 and over, red.
 */
export function temperatureBand(p: HourlyPoint): Band {
  const f = p.apparentTemperature ?? p.temperature;
  if (f <= -5 || f >= 30) return 'red';
  if (f < 3 || f >= 25) return 'amber';
  return 'green';
}

/**
 * Moon, for a dark sky: below the horizon or under a quarter lit is green; up and a quarter to
 * three-quarters lit amber; up and brighter red (washes out the stars).
 */
export function moonBand(m: { lit: number; altitude: number }): Band {
  if (m.altitude <= 0 || m.lit < 0.25) return 'green';
  return m.lit >= 0.75 ? 'red' : 'amber';
}

export function scoreHour(p: HourlyPoint, lat: number, lon: number): HourScore {
  const mid = sunPosition(p.time + HOUR / 2, lat, lon);
  const light = hourLight(p, lat, lon);
  const mode = modeFor(mid.altitude);
  const factors: Partial<Record<FactorKey, Band>> = {};
  if (mode === 'day') {
    factors.cloud = dayCloudBand(p, light);
    // Below the horizon (golden hour's twilight end) there is no sun to judge.
    if (mid.altitude >= 0) factors.sun = sunBand(light);
  } else {
    factors.cloud = nightCloudBand(p);
    factors.wind = windBand(p);
  }
  const mist = mistBand(p);
  if (mist) factors.mist = mist;
  factors.rain = rainBand(p);
  const band = worst(Object.values(factors) as Band[]);

  let main: MainFactor;
  const f = factors;
  if (isWet(p) || f.rain === 'red' || (f.rain === 'amber' && band === 'amber' && RANK[f.cloud!] < 1 && RANK[f.sun ?? 'green'] < 1)) main = 'rain';
  else if (f.mist && f.mist !== 'green' && RANK[f.mist] >= RANK[band]) main = 'mist';
  else if (mode === 'night') main = f.wind === 'red' && f.cloud !== 'red' ? 'wind' : f.cloud === 'green' ? 'night' : 'cloud';
  else if (mid.altitude < 2) main = f.cloud === 'green' ? 'twilight' : 'cloud';
  else if (light.sunshine >= 0.5) main = 'sun';
  else if (light.sunshine > 0.15) main = 'cloud';
  else main = light.brightness >= 0.6 ? 'bright' : 'dull';

  return { time: p.time, band, mode, factors, main, light, sunAltitude: mid.altitude, sunAzimuth: mid.azimuth, point: p };
}

/** True when any part of the hour is between the start of morning blue hour and the end of evening blue hour. */
export function isPhotoHour(time: number, lat: number, lon: number): boolean {
  const a = sunPosition(time, lat, lon).altitude;
  const b = sunPosition(time + HOUR, lat, lon).altitude;
  return Math.max(a, b) >= -6;
}

/**
 * A day's or night's light from its hours, so one good hour can't make a poor day look good:
 * green with at least `need` green hours, amber with at least `need` amber-or-better hours, else red.
 * When fewer hours are left than `need`, all of them must qualify. Null when there are none.
 */
export function spanBand(hours: HourScore[], need: number): Band | null {
  if (!hours.length) return null;
  const n = Math.min(need, hours.length);
  if (hours.filter((h) => h.band === 'green').length >= n) return 'green';
  if (hours.filter((h) => h.band !== 'red').length >= n) return 'amber';
  return 'red';
}

/** Daylight needs 3 good hours; a night needs 2 (Neil approved, 2026-12-10). */
export const DAY_HOURS_NEEDED = 3;
export const NIGHT_HOURS_NEEDED = 2;

export interface BestSpell {
  start: number;
  /** End of the last hour. */
  end: number;
  band: Band;
  hours: number;
}

/** The longest run of back-to-back hours at the best light reached (green, else amber). */
export function bestSpell(hours: HourScore[]): BestSpell | null {
  for (const want of ['green', 'amber'] as Band[]) {
    let best: BestSpell | null = null;
    let run: HourScore[] = [];
    const close = () => {
      if (run.length && (!best || run.length > best.hours))
        best = { start: run[0].time, end: run[run.length - 1].time + HOUR, band: want, hours: run.length };
      run = [];
    };
    for (const h of hours) {
      if (h.band === want && (!run.length || h.time === run[run.length - 1].time + HOUR)) run.push(h);
      else {
        close();
        if (h.band === want) run.push(h);
      }
    }
    close();
    if (best) return best;
  }
  return null;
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

const DRONE_RANK: Record<DroneLevel, number> = { green: 0, orange: 1, red: 2 };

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
  for (const c of checks) if (DRONE_RANK[c.level] > DRONE_RANK[worst.level]) worst = c;
  return worst;
}
