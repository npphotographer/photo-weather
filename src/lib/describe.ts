import { brightnessWord } from './light';
import { cloudBase, isWet, rainChance, rainIntensity, type HourScore } from './score';
import { formatClock } from './time';
import type { HourlyPoint } from './types';
import { DEFAULT_UNITS, formatTemp, formatWind, type Units } from './units';

/**
 * The one-line, plain-English detail lines shown when an hour is opened.
 * Order agreed with Neil: Cloud, Brightness + Sun, Rain, Wind, Visibility, Temperature.
 */

const round5 = (x: number) => Math.round(x / 5) * 5;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function cloudLine(p: HourlyPoint): string {
  if (p.cloudTotal < 10) return 'Clear sky';
  const layers: string[] = [];
  if (p.cloudLow >= 20) layers.push('low');
  if (p.cloudMid >= 20) layers.push('mid-level');
  if (p.cloudHigh >= 20) layers.push('high');
  let kind: string;
  if (layers.length === 0) kind = 'Patchy cloud';
  else if (layers.length === 1 && layers[0] === 'high') kind = 'Thin, high cloud';
  else kind = `${cap(layers.length === 3 ? 'low, mid-level and high' : layers.join(' and '))} cloud`;
  const base = p.cloudLow >= 20 ? cloudBase(p) : null;
  const baseText = base != null && base < 1500 ? ` (base about ${Math.max(50, Math.round(base / 50) * 50)} m)` : '';
  return `${kind}${baseText} with ${round5(p.cloudTotal)}% cover`;
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export function compassWord(bearing: number): string {
  return COMPASS[Math.round((((bearing % 360) + 360) % 360) / 45) % 8];
}

export function brightnessSunLine(h: HourScore): string {
  const alt = Math.round(h.sunAltitude);
  if (h.sunAltitude < -6) return 'Dark: night';
  if (h.sunAltitude < -4) return 'Sun below the horizon: blue hour';
  if (h.sunAltitude < 0) return `Sun just below the horizon in the ${compassWord(h.sunAzimuth)}`;
  const w = brightnessWord(h.light);
  // Where the sun is only matters when it can be seen (Neil, 2026-12-09).
  if (w !== 'Sunny' && w !== 'Sunny spells') return `${w}, no visible sunshine`;
  const height = h.sunAltitude < 20 ? 'low ' : h.sunAltitude > 45 ? 'high ' : '';
  return `${w}, ${height}in the ${compassWord(h.sunAzimuth)}, ${alt}° high`;
}

function hoursText(n: number): string {
  return n === 1 ? 'an hour' : `${n} hours`;
}

function precipWord(hours: HourlyPoint[]): string {
  const snowy = hours.some((p) => (p.snowfall ?? 0) > 0 && p.temperature <= 1);
  return snowy ? 'snow' : 'rain';
}

/**
 * Rain for this hour and what follows it in the day: e.g.
 * "70% chance of light rain at 11am for an hour", or "Dry for the rest of the day".
 * `rest` is this hour followed by the later hours (the same day, and beyond, for spell length).
 */
export function rainLine(rest: HourlyPoint[], timeZone: string, dayEnd: number): string {
  const start = rest.findIndex((p) => p.time < dayEnd && isWet(p));
  if (start < 0) {
    const today = rest.filter((p) => p.time < dayEnd);
    const max = Math.max(0, ...today.map(rainChance));
    return max >= 20 ? `Dry for the rest of the day, ${Math.round(max)}% chance of a shower` : 'Dry for the rest of the day';
  }
  let end = start;
  while (end + 1 < rest.length && isWet(rest[end + 1])) end++;
  const spell = rest.slice(start, end + 1);
  const chance = Math.round(Math.max(...spell.map(rainChance)));
  const intensity = rainIntensity(Math.max(...spell.map((p) => p.precipitation))) ?? 'light';
  const what = `${chance}% chance of ${intensity} ${precipWord(spell)}`;
  const when = `at ${formatClock(spell[0].time, timeZone)} for ${hoursText(spell.length)}`;
  return start === 0 ? `${what} ${when}` : `Dry until ${formatClock(spell[0].time, timeZone)}, then ${what} for ${hoursText(spell.length)}`;
}

/** Agreed scale: calm, light breeze, breezy, windy, strong winds, gale. Speeds in mph. */
export function windWord(mph: number): string {
  if (mph < 4) return 'calm';
  if (mph < 13) return 'light breeze';
  if (mph < 19) return 'breezy';
  if (mph < 31) return 'windy';
  if (mph < 47) return 'strong winds';
  return 'gale';
}

export function windLine(p: HourlyPoint, units: Units = DEFAULT_UNITS): string {
  const gust = Math.round(p.windGust);
  const base = cap(windWord(p.windSpeed));
  return gust >= 10 && gust >= p.windSpeed + 5 ? `${base}, gusting to ${formatWind(p.windGust, units.wind)}` : base;
}

/** Met Office visibility scale, with the likely cause when it is reduced. */
export function visibilityLine(p: HourlyPoint): string {
  const v = p.visibility;
  if (v == null) return 'No visibility forecast';
  const km = v / 1000;
  const damp = (p.humidity ?? 90) >= 85;
  const kmText = km < 1 ? `${Math.round(v / 50) * 50} m` : `${Math.round(km)} km`;
  if (km < 1) return `Very poor, ${damp ? 'fog' : 'thick haze'} (${kmText})`;
  if (km < 4) return `Poor, ${damp ? 'misty' : 'hazy'} (${kmText})`;
  if (km < 10) return `Moderate, ${damp ? 'a little misty' : 'a little hazy'} (${kmText})`;
  if (km < 20) return 'Good, clear views into the distance';
  if (km < 40) return 'Very good, clear views into the distance';
  return 'Excellent, very clear views into the distance';
}

export function temperatureLine(p: HourlyPoint, units: Units = DEFAULT_UNITS): string {
  const t = Math.round(p.temperature);
  const f = p.apparentTemperature == null ? null : Math.round(p.apparentTemperature);
  const show = (c: number) => formatTemp(c, units.temp);
  return f != null && Math.abs(f - t) >= 2 ? `${show(p.temperature)}, but feels like ${show(p.apparentTemperature!)}` : show(p.temperature);
}

/** One or two words for an hour's header, next to its icon: "Sunny", "Gloomy", "Light rain", "Clear night". */
export function hourSummary(h: HourScore): string {
  const p = h.point;
  if (h.main === 'rain') {
    const kind = (p.snowfall ?? 0) > 0 && p.temperature <= 1 ? 'snow' : 'rain';
    const intensity = rainIntensity(p.precipitation);
    if (intensity) return cap(`${intensity} ${kind}`);
    return rainChance(p) >= 50 ? cap(`${kind} likely`) : `Chance of ${kind}`;
  }
  if (h.main === 'mist') {
    const fog = (p.visibility ?? 99999) < 1000;
    return fog ? 'Fog' : (p.humidity ?? 90) >= 85 ? 'Mist' : 'Haze';
  }
  if (h.sunAltitude < -6) {
    if (h.main === 'wind') return 'Windy night';
    if (h.main === 'cloud') return h.factors.cloud === 'red' ? 'Cloudy night' : p.cloudLow < 10 && p.cloudMid < 10 ? 'Thin high cloud' : 'Patchy cloud';
    return h.factors.wind === 'green' ? 'Clear and calm' : 'Clear night';
  }
  if (h.sunAltitude < 2) {
    if (h.main === 'wind') return 'Windy';
    if (h.main === 'cloud') return 'Cloudy';
    return h.sunAltitude < -4 ? 'Blue hour' : 'Clear twilight';
  }
  return brightnessWord(h.light);
}
