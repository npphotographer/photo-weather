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
  /** All 24 hours still to come, scored (night hours on clear, dry sky). */
  hours: HourScore[];
  /** Best daylight hour of the day (any hour once daylight is over), or null when no hours remain. */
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
        .filter((p) => p.time + HOUR > now)
        .map((p) => scoreHour(p, lat, lon));
      return {
        key: g.key,
        start,
        end,
        hours,
        // The strip shows the best daylight (blue hour to blue hour) so a clear night can't hide a wet day.
        score: dayScore(hours.filter((h) => isPhotoHour(h.time, lat, lon))) ?? dayScore(hours),
        // Noon-ish of the day, so SunCalc picks the right date in the location's zone.
        light: dayLight(start + 12 * HOUR, lat, lon),
        from: f.hours.filter((p) => p.time >= start),
      };
    })
    .filter((d) => d.hours.length > 0);
}
