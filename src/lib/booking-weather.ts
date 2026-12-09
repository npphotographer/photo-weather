import type { Booking } from './bookings';
import { buildDays, type ForecastDay } from './days';
import type { Place } from './geocode';
import { isPhotoHour, type HourScore } from './score';
import { dayKey } from './time';
import type { Forecast } from './types';

const HOUR = 3600_000;

export type BookingWeather =
  | { status: 'loading' }
  | { status: 'noplace' }
  | { status: 'error'; message: string }
  /** Too far ahead: the forecast reaches this booking from `from`. */
  | { status: 'later'; place: Place; tz: string; from: number }
  | { status: 'ok'; place: Place; tz: string; day: ForecastDay; hour: HourScore; allDay: boolean };

export function weatherFor(b: Booking, place: Place, f: Forecast, now = Date.now()): BookingWeather {
  const tz = f.timezone;
  const days = buildDays(f, now);
  const key = b.date ?? dayKey(b.start, tz);
  const day = days.find((d) => d.key === key);
  if (!day) {
    const last = days[days.length - 1];
    if (last && key > last.key) return { status: 'later', place, tz, from: (b.date ? Date.parse(`${b.date}T12:00:00Z`) : b.start) - (days.length - 1) * 24 * HOUR };
    return { status: 'error', message: 'No forecast for this day' };
  }
  let hour: HourScore | undefined;
  if (b.date) {
    // All-day booking: the best daylight hour, as on the day strip.
    const light = day.hours.filter((h) => isPhotoHour(h.time, f.latitude, f.longitude));
    hour = (light.length ? light : day.hours).reduce((a, h) => (h.score > a.score ? h : a));
  } else {
    hour = day.hours.find((h) => b.start >= h.time && b.start < h.time + HOUR) ?? day.hours[0];
  }
  return { status: 'ok', place, tz, day, hour, allDay: !!b.date };
}
