import { BLUE_HOUR_HIGH, BLUE_HOUR_LOW, dayLight, GOLDEN_HOUR_HIGH, sunPosition, type SunPosition } from './sun';

const MIN = 60_000;
const HOUR = 60 * MIN;
/** Sun's centre at this height = top edge on the horizon (sunrise / sunset), as SunCalc uses. */
export const HORIZON = -0.833;
/** Path points are this far apart. */
export const STEP = 5 * MIN;

/** Offset of a time zone from UTC at an instant, in ms (e.g. +1h for BST). */
function zoneOffset(time: number, timeZone: string): number {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(new Date(time))) p[x.type] = Number(x.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(time / 1000) * 1000;
}

/** The instant of local midnight starting the day `key` (YYYY-MM-DD) in `timeZone`. */
export function zonedMidnight(key: string, timeZone: string): number {
  const [y, m, d] = key.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  let t = guess - zoneOffset(guess, timeZone);
  // A second pass settles days when the clocks change near midnight.
  t = guess - zoneOffset(t, timeZone);
  return t;
}

export interface PathPoint extends SunPosition {
  time: number;
}

export interface SunDay {
  /** Slider range: from the hour before morning blue hour to the hour after evening blue hour. */
  from: number;
  to: number;
  /** The sun every 5 minutes across the range. */
  points: PathPoint[];
  /** Compass bearings of sunrise and sunset, or null when the sun doesn't rise or set. */
  riseBearing: number | null;
  setBearing: number | null;
  /** The sun at its highest. */
  apex: PathPoint;
}

/** Everything the Sun tracker draws for one day at one place. */
export function sunDay(key: string, timeZone: string, lat: number, lon: number): SunDay {
  const midnight = zonedMidnight(key, timeZone);
  const end = zonedMidnight(nextKey(key), timeZone);
  const light = dayLight(midnight + 12 * HOUR, lat, lon);
  const first = light.morningBlue[0]?.getTime() ?? light.sunrise?.getTime();
  const last = light.eveningBlue[1]?.getTime() ?? light.sunset?.getTime();
  let from = midnight;
  let to = end;
  if (first !== undefined && last !== undefined && first > midnight && last < end) {
    from = Math.max(midnight, Math.floor((first - midnight) / HOUR) * HOUR + midnight);
    to = Math.min(end, Math.ceil((last - midnight) / HOUR) * HOUR + midnight);
  }
  const points: PathPoint[] = [];
  for (let time = from; time <= to; time += STEP) points.push({ time, ...sunPosition(time, lat, lon) });
  const apex = points.reduce((a, b) => (b.altitude > a.altitude ? b : a));
  const bearing = (d: Date | null) => (d ? sunPosition(d.getTime(), lat, lon).azimuth : null);
  return { from, to, points, riseBearing: bearing(light.sunrise), setBearing: bearing(light.sunset), apex };
}

function nextKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const n = new Date(Date.UTC(y, m - 1, d + 1));
  return n.toISOString().slice(0, 10);
}

/** The runs of the path where the sun's height is within [low, high), split where they break. */
export function runs(points: PathPoint[], low: number, high: number): PathPoint[][] {
  const out: PathPoint[][] = [];
  let cur: PathPoint[] = [];
  for (const p of points) {
    if (p.altitude >= low && p.altitude < high) cur.push(p);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Path pieces for each colour on the arc, matching the Forecast light times. */
export function arcPieces(points: PathPoint[]) {
  return {
    up: runs(points, HORIZON, 91),
    golden: runs(points, BLUE_HOUR_HIGH, GOLDEN_HOUR_HIGH),
    blue: runs(points, BLUE_HOUR_LOW, BLUE_HOUR_HIGH),
  };
}

/** A point on a circle of radius r round (cx, cy), at a compass bearing (0 = up/north). */
export function onCircle(bearing: number, r: number, cx: number, cy: number) {
  const a = (bearing * Math.PI) / 180;
  return { x: cx + r * Math.sin(a), y: cy - r * Math.cos(a) };
}

/** SVG path through the points on a circle, by bearing. */
export function circlePath(points: PathPoint[], r: number, cx: number, cy: number): string {
  return points
    .map((p, i) => {
      const q = onCircle(p.azimuth, r, cx, cy);
      return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    })
    .join(' ');
}

/** The time on the slider to open at: now if it's in range, else the sun's highest point. */
export function startTime(day: SunDay, now = Date.now()): number {
  if (now >= day.from && now <= day.to) return Math.round((now - day.from) / STEP) * STEP + day.from;
  return day.apex.time;
}
