import { dayScore, isPhotoHour, scoreHour, type HourScore } from './score';
import { dayLight, type DayLight } from './sun';
import { dayKey, groupByDay } from './time';
import type { Forecast, HourlyPoint } from './types';

const HOUR = 3600_000;

export interface ForecastDay {
  key: string;
  /** Start of the first forecast hour of the day. */
  start: number;
  /** End of the last forecast hour of the day. */
  end: number;
  /** Daylight hours (blue hour to blue hour) still to come, scored. */
  hours: HourScore[];
  /** Best hour of the day, or null when no daylight hours remain. */
  score: number | null;
  light: DayLight;
  /** Every forecast hour from the start of this day to the end of the forecast, for rain spells. */
  from: HourlyPoint[];
}

export function buildDays(f: Forecast, now = Date.now()): ForecastDay[] {
  const { latitude: lat, longitude: lon, timezone } = f;
  const todayKey = dayKey(now, timezone);
  return groupByDay(f.hours, timezone)
    .filter((g) => g.key >= todayKey)
    .map((g) => {
      const start = g.items[0].time;
      const end = g.items[g.items.length - 1].time + HOUR;
      const hours = g.items
        .filter((p) => p.time + HOUR > now && isPhotoHour(p.time, lat, lon))
        .map((p) => scoreHour(p, lat, lon));
      return {
        key: g.key,
        start,
        end,
        hours,
        score: dayScore(hours),
        // Noon-ish of the day, so SunCalc picks the right date in the location's zone.
        light: dayLight(start + 12 * HOUR, lat, lon),
        from: f.hours.filter((p) => p.time >= start),
      };
    })
    .filter((d) => d.hours.length > 0 || d.key === todayKey);
}
