import type { HourlyPoint, LightGoal } from './types';
import { lightPhase, sunPosition, type LightPhase } from './sun';

export type Impact = 'good' | 'bad' | 'neutral';
export interface Reason {
  text: string;
  impact: Impact;
}
export type Confidence = 'high' | 'medium' | 'low';

export interface HourScore {
  time: number;
  /** 0–10, one decimal. Null when this hour cannot give the chosen light at all. */
  score: number | null;
  reasons: Reason[];
  phase: LightPhase;
  sunAltitude: number;
  sunAzimuth: number;
  confidence: Confidence;
  point: HourlyPoint;
}

const HOUR = 3600_000;
const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const pct = (x: number) => `${Math.round(x)}%`;

export function confidenceFor(time: number, now: number): Confidence {
  const days = (time - now) / (24 * HOUR);
  if (days <= 2) return 'high';
  if (days <= 6) return 'medium';
  return 'low';
}

/** Rain, wind and visibility: the checks every light goal shares. Returns a 0–1 factor. */
function commonFactor(p: HourlyPoint, goal: LightGoal, reasons: Reason[]): number {
  let f = 1;

  const chance = p.precipProbability ?? (p.precipitation > 0.1 ? 70 : 10);
  if (p.precipitation >= 1) {
    f *= 0.15;
    reasons.push({ text: `Rain: ${p.precipitation.toFixed(1)} mm in the hour`, impact: 'bad' });
  } else if (p.precipitation >= 0.2) {
    f *= 0.4;
    reasons.push({ text: 'Light rain or showers', impact: 'bad' });
  } else if (chance >= 70) {
    f *= 0.5;
    reasons.push({ text: `Rain likely (${pct(chance)})`, impact: 'bad' });
  } else if (chance >= 40) {
    f *= 0.8;
    reasons.push({ text: `Some chance of rain (${pct(chance)})`, impact: 'bad' });
  } else if (chance < 20) {
    reasons.push({ text: 'Dry', impact: 'good' });
  }

  if (p.windGust > 40) {
    f *= 0.4;
    reasons.push({ text: `Gusts to ${Math.round(p.windGust)} mph: tripod and safety risk`, impact: 'bad' });
  } else if (p.windGust > 28) {
    f *= 0.75;
    reasons.push({ text: `Gusty, up to ${Math.round(p.windGust)} mph`, impact: 'bad' });
  } else if (p.windSpeed < 8) {
    reasons.push({ text: `Calm (${Math.round(p.windSpeed)} mph)`, impact: 'good' });
  }

  if (p.visibility !== null) {
    if (p.visibility < 1000) {
      // Fog can be wanted for a moody sky, so it costs less there.
      f *= goal === 'dramatic' ? 0.8 : 0.4;
      reasons.push({ text: 'Fog or thick mist', impact: goal === 'dramatic' ? 'neutral' : 'bad' });
    } else if (p.visibility < 5000) {
      f *= 0.8;
      reasons.push({ text: `Hazy (visibility ${(p.visibility / 1000).toFixed(1)} km)`, impact: 'bad' });
    } else if (p.visibility > 20000) {
      reasons.push({ text: 'Clear air, good visibility', impact: 'good' });
    }
  }
  return f;
}

/** How likely the sun is to get through, 0–1, from the three cloud layers. */
export function sunChance(p: HourlyPoint): number {
  return (1 - p.cloudLow / 100) * (1 - (0.6 * p.cloudMid) / 100) * (1 - (0.25 * p.cloudHigh) / 100);
}

function goalFactor(
  goal: LightGoal,
  p: HourlyPoint,
  prev: HourlyPoint[],
  altStart: number,
  altEnd: number,
  phase: LightPhase,
  reasons: Reason[],
): number | null {
  const altMax = Math.max(altStart, altEnd);
  const altMin = Math.min(altStart, altEnd);

  switch (goal) {
    case 'direct-sun': {
      if (altMax < 0) return null;
      const s = sunChance(p);
      if (p.cloudTotal < 20) reasons.push({ text: 'Clear sky', impact: 'good' });
      if (p.cloudLow > 50) reasons.push({ text: `Low cloud ${pct(p.cloudLow)} likely blocks the sun`, impact: 'bad' });
      else if (p.cloudMid > 60) reasons.push({ text: `Mid-level cloud ${pct(p.cloudMid)} may dim the sun`, impact: 'bad' });
      if (p.cloudHigh >= 20 && p.cloudHigh <= 60 && p.cloudLow < 30)
        reasons.push({ text: 'Thin high cloud adds interest to the sky', impact: 'good' });
      if (phase === 'golden') reasons.push({ text: 'Golden hour: warm, low sun', impact: 'good' });
      return clamp(s * (phase === 'golden' ? 1.1 : 1));
    }
    case 'soft': {
      if (altMax < 3) return null;
      const cover = clamp((p.cloudTotal - 40) / 50);
      let f = cover * (altMax > 15 ? 1 : 0.8);
      if (p.cloudTotal >= 85) reasons.push({ text: `Full cloud cover (${pct(p.cloudTotal)}): even light`, impact: 'good' });
      else if (p.cloudTotal >= 60) reasons.push({ text: `Mostly cloudy (${pct(p.cloudTotal)})`, impact: 'neutral' });
      else reasons.push({ text: `Only ${pct(p.cloudTotal)} cloud: likely harsh sun and shadows`, impact: 'bad' });
      const last = prev[prev.length - 1];
      if (last && Math.abs(last.cloudTotal - p.cloudTotal) > 30) {
        f *= 0.8;
        reasons.push({ text: 'Cloud changing quickly: light may flicker', impact: 'bad' });
      }
      if (altMax <= 15) reasons.push({ text: 'Sun low: light will be dimmer', impact: 'neutral' });
      return clamp(f);
    }
    case 'dramatic': {
      if (altMax < -4) return null;
      const upper = Math.max(p.cloudMid, p.cloudHigh);
      let f = Math.max(0.2, 1 - Math.abs(upper - 50) / 50);
      if (upper >= 25 && upper <= 75) reasons.push({ text: `Broken mid or high cloud (${pct(upper)})`, impact: 'good' });
      else if (p.cloudTotal < 15) reasons.push({ text: 'Clear sky: little drama', impact: 'bad' });
      else if (upper > 75) reasons.push({ text: `Heavy upper cloud (${pct(upper)}): flat sky`, impact: 'bad' });
      if (p.cloudLow > 60) {
        f *= 0.3;
        reasons.push({ text: `Low cloud ${pct(p.cloudLow)} blocks light and colour`, impact: 'bad' });
      } else if (p.cloudLow > 40) {
        f *= 0.6;
        reasons.push({ text: `Some low cloud (${pct(p.cloudLow)})`, impact: 'bad' });
      }
      if (phase === 'golden' || phase === 'blue') {
        f *= 1.25;
        reasons.push({ text: 'Near sunrise or sunset: chance of colour', impact: 'good' });
      }
      const recentRain = prev.slice(-3).reduce((sum, h) => sum + h.precipitation, 0);
      if (recentRain > 0.3 && p.precipitation < 0.1) {
        f *= 1.2;
        reasons.push({ text: 'Clearing after rain', impact: 'good' });
      }
      return clamp(f);
    }
    case 'twilight': {
      // The hour must overlap the band from just below sunset to the end of civil twilight.
      if (altMax < -8 || altMin > 0) return null;
      const clarity = (1 - (0.8 * p.cloudLow) / 100) * (1 - (0.5 * p.cloudMid) / 100) * (1 - (0.2 * p.cloudHigh) / 100);
      if (p.cloudTotal < 30) reasons.push({ text: 'Mostly clear sky for a deep blue', impact: 'good' });
      if (p.cloudLow > 50) reasons.push({ text: `Low cloud ${pct(p.cloudLow)}: grey sky likely`, impact: 'bad' });
      reasons.push({ text: 'Blue hour falls in this hour', impact: 'good' });
      return clamp(clarity);
    }
  }
}

export function scoreHour(
  p: HourlyPoint,
  prev: HourlyPoint[],
  goal: LightGoal,
  lat: number,
  lon: number,
  now = Date.now(),
): HourScore {
  const start = sunPosition(p.time, lat, lon);
  const mid = sunPosition(p.time + HOUR / 2, lat, lon);
  const end = sunPosition(p.time + HOUR, lat, lon);
  const phase = lightPhase(mid.altitude);
  const reasons: Reason[] = [];
  const g = goalFactor(goal, p, prev, start.altitude, end.altitude, phase, reasons);
  let score: number | null = null;
  if (g !== null) {
    const c = commonFactor(p, goal, reasons);
    score = Math.round(g * c * 100) / 10;
  } else {
    reasons.length = 0;
    reasons.push({ text: notPossibleText(goal), impact: 'neutral' });
  }
  return {
    time: p.time,
    score,
    reasons,
    phase,
    sunAltitude: mid.altitude,
    sunAzimuth: mid.azimuth,
    confidence: confidenceFor(p.time, now),
    point: p,
  };
}

function notPossibleText(goal: LightGoal): string {
  switch (goal) {
    case 'direct-sun':
      return 'Sun is below the horizon';
    case 'soft':
      return 'Not enough daylight';
    case 'dramatic':
      return 'Too dark';
    case 'twilight':
      return 'Not twilight';
  }
}

export function scoreForecast(hours: HourlyPoint[], goal: LightGoal, lat: number, lon: number, now = Date.now()): HourScore[] {
  return hours
    .map((p, i) => scoreHour(p, hours.slice(Math.max(0, i - 3), i), goal, lat, lon, now))
    .filter((h) => h.time + HOUR > now);
}

/** Nearer forecasts are more trustworthy, so they rank a little higher at equal scores. */
const CONFIDENCE_WEIGHT: Record<Confidence, number> = { high: 1, medium: 0.95, low: 0.85 };
const rankValue = (s: HourScore) => (s.score ?? 0) * CONFIDENCE_WEIGHT[s.confidence];

/** The best hours, at least `gapHours` apart, best first (score weighted by forecast confidence). */
export function bestSlots(scores: HourScore[], count = 5, gapHours = 3, minScore = 5): HourScore[] {
  const sorted = scores
    .filter((s): s is HourScore & { score: number } => s.score !== null && s.score >= minScore)
    .sort((a, b) => rankValue(b) - rankValue(a) || a.time - b.time);
  const picked: HourScore[] = [];
  for (const s of sorted) {
    if (picked.every((p) => Math.abs(p.time - s.time) >= gapHours * HOUR)) picked.push(s);
    if (picked.length >= count) break;
  }
  return picked;
}

/** One line that sums up the hour, for lists. */
export function headline(s: HourScore): string {
  const good = s.reasons.find((r) => r.impact === 'good');
  const bad = s.reasons.find((r) => r.impact === 'bad');
  if (s.score === null) return s.reasons[0]?.text ?? '';
  if (s.score >= 6) return good?.text ?? bad?.text ?? '';
  return bad?.text ?? good?.text ?? '';
}
