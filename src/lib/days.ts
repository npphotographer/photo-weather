import {
  bestSpell,
  DAY_HOURS_NEEDED,
  NIGHT_HOURS_NEEDED,
  scoreHour,
  spanBand,
  type Band,
  type BestSpell,
  type HourScore,
} from './score';
import { dayLight, type DayLight } from './sun';
import { dayKey, groupByDay } from './time';
import type { Forecast, HourlyPoint } from './types';

const HOUR = 3600_000;

export interface ForecastDay {
  key: string;
  latitude: number;
  longitude: number;
  /** Start of the first forecast hour of the day. */
  start: number;
  /** End of the last forecast hour of the day. */
  end: number;
  /** All the hours of the day still to come, scored. */
  hours: HourScore[];
  /** Day photography light for the day (golden hour and daylight), or null when none is left. */
  dayBand: Band | null;
  /** Night photography light for the night that starts this evening (into the next morning). */
  nightBand: Band | null;
  /** One light per hour, midnight to midnight; null for hours already gone or not forecast. */
  bar: (Band | null)[];
  bestDay: BestSpell | null;
  bestNight: BestSpell | null;
  light: DayLight;
  /** Every forecast hour from the start of this day to the end of the forecast, for rain spells. */
  from: HourlyPoint[];
}

export function buildDays(f: Forecast, now = Date.now()): ForecastDay[] {
  const { latitude: lat, longitude: lon, timezone } = f;
  const todayKey = dayKey(now, timezone);
  const scored = new Map<number, HourScore>();
  const score = (p: HourlyPoint) => {
    let s = scored.get(p.time);
    if (!s) scored.set(p.time, (s = scoreHour(p, lat, lon)));
    return s;
  };
  const future = (p: HourlyPoint) => p.time + HOUR > now;
  return groupByDay(f.hours, timezone)
    .filter((g) => g.key >= todayKey)
    .map((g) => {
      const start = g.items[0].time;
      const end = g.items[g.items.length - 1].time + HOUR;
      const hours = g.items.filter(future).map(score);
      const dayHours = hours.filter((h) => h.mode === 'day');
      // The night that starts this evening: night hours from midday today to midday tomorrow.
      const nightHours = f.hours
        .filter((p) => p.time >= start + 12 * HOUR && p.time < start + 36 * HOUR && future(p))
        .map(score)
        .filter((h) => h.mode === 'night');
      // 24 slots, one per local clock hour.
      const bar: (Band | null)[] = Array(24).fill(null);
      for (const p of g.items) if (future(p)) bar[localHour(p.time, timezone)] = score(p).band;
      return {
        key: g.key,
        latitude: lat,
        longitude: lon,
        start,
        end,
        hours,
        dayBand: spanBand(dayHours, DAY_HOURS_NEEDED),
        nightBand: spanBand(nightHours, NIGHT_HOURS_NEEDED),
        bar,
        bestDay: bestSpell(dayHours),
        bestNight: bestSpell(nightHours),
        // Noon-ish of the day, so SunCalc picks the right date in the location's zone.
        light: dayLight(start + 12 * HOUR, lat, lon),
        from: f.hours.filter((p) => p.time >= start),
      };
    })
    .filter((d) => d.hours.length > 0);
}

/** The local clock hour (0–23) at `time`. */
function localHour(time: number, timeZone: string): number {
  const h = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date(time));
  return Number(h) % 24;
}
