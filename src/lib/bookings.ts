/**
 * Turning calendar events into booked shoots (Neil, 2026-12-08):
 * - only calendars the user ticked in Settings,
 * - only events with a location (that is what makes an event a shoot),
 * - named by the event title, with an optional filter word (Neil uses "JOB:", so
 *   "JOB: Smith" becomes "Smith" and events without the word are left out).
 */
import { dayKey } from './time';

/** One calendar event, in the same shape whichever calendar it came from. */
export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  location: string;
  /** Start, ms since epoch. For an all-day event, midnight UTC of its date (see `date`). */
  start: number;
  /** For all-day events: the date, e.g. "2026-12-10". */
  date?: string;
  /** End, ms since epoch (timed events). */
  end?: number;
  /** For all-day events: the day after the last day, e.g. "2026-12-11" (as calendars store it). */
  endDate?: string;
}

export interface Booking {
  id: string;
  client: string;
  location: string;
  start: number;
  date?: string;
}

/** The text after the filter word, without the colon or dash that usually follows it. */
export function stripWord(title: string, word: string): string | null {
  const t = title.trim();
  // Brackets, emoji or a dash before the word don't count: "[JOB] Smith", "📷 JOB: Smith".
  const w = word.trim().replace(/^[^A-Za-z0-9\u00C0-\u024F]+|[^A-Za-z0-9\u00C0-\u024F]+$/g, '');
  if (!w) return t;
  const rest = t.replace(/^[^A-Za-z0-9\u00C0-\u024F]+/, '');
  if (rest.slice(0, w.length).toLowerCase() !== w.toLowerCase()) return null;
  // A whole word only: "JOB" doesn't catch "Jobcentre".
  if (/^[A-Za-z0-9\u00C0-\u024F]/.test(rest.slice(w.length)) && /[A-Za-z0-9\u00C0-\u024F]$/.test(w)) return null;
  return rest.slice(w.length).replace(/^[\s:;\-–—|\]\)}>.]+/, '').trim();
}

const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function nextDay(date: string): string {
  return new Date(Date.parse(`${date}T12:00:00Z`) + 24 * 3600_000).toISOString().slice(0, 10);
}

/**
 * A shoot leaves the list once it is over (Neil, 2026-12-11): a timed event at its end time
 * (an hour after its start if it has none), an all-day event after its last day.
 */
export function isPast(e: CalendarEvent, now: number, zone = localZone()): boolean {
  if (e.date) return dayKey(now, zone) >= (e.endDate && e.endDate > e.date ? e.endDate : nextDay(e.date));
  const end = e.end && e.end > e.start ? e.end : e.start + 3600_000;
  return end <= now;
}

/** Why the list is empty, in counts and a few event titles, so the user can see what to change. */
export interface EmptyReason {
  /** Upcoming events in the ticked calendars. */
  upcoming: number;
  withLocation: number;
  withWord: number;
  /** Shoots the user removed from the list. */
  removed: number;
  /** Titles that start with the word but have no location (they can't get a forecast). */
  wordNoLocation: CalendarEvent[];
  /** Upcoming events with a location whose title doesn't start with the word. */
  otherTitles: CalendarEvent[];
}

export function explainEmpty(events: CalendarEvent[], opts: { calendars: string[]; filter: string; hidden?: string[]; now?: number }): EmptyReason {
  const now = opts.now ?? Date.now();
  const hidden = new Set(opts.hidden ?? []);
  const all = events.filter((e) => opts.calendars.includes(e.calendarId) && !isPast(e, now));
  const up = all.filter((e) => !hidden.has(bookingId(e))).sort((a, b) => a.start - b.start);
  const located = up.filter((e) => e.location.trim());
  const worded = up.filter((e) => stripWord(e.title, opts.filter) !== null);
  return {
    upcoming: up.length,
    withLocation: located.length,
    withWord: worded.length,
    removed: all.length - up.length,
    wordNoLocation: worded.filter((e) => !e.location.trim()).slice(0, 3),
    otherTitles: located.filter((e) => stripWord(e.title, opts.filter) === null).slice(0, 3),
  };
}

/** A booking's id, also used to remember shoots the user removed from the list. */
export const bookingId = (e: CalendarEvent) => `${e.calendarId}/${e.id}`;

export function toBookings(events: CalendarEvent[], opts: { calendars: string[]; filter: string; hidden?: string[]; now?: number }): Booking[] {
  const now = opts.now ?? Date.now();
  const hidden = new Set(opts.hidden ?? []);
  const seen = new Set<string>();
  const out: Booking[] = [];
  for (const e of events) {
    if (!opts.calendars.includes(e.calendarId)) continue;
    const location = e.location.trim();
    if (!location) continue;
    const client = stripWord(e.title, opts.filter);
    if (client === null) continue;
    // Today's shoots stay on the list all day; earlier ones drop off.
    if (isPast(e, now) || hidden.has(bookingId(e))) continue;
    // The same event can sit in two ticked calendars.
    const dupe = `${client}|${location}|${e.start}`;
    if (seen.has(dupe)) continue;
    seen.add(dupe);
    out.push({ id: bookingId(e), client: client || 'Untitled shoot', location, start: e.start, date: e.date });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Google Calendar's event shape (only the fields we read). */
export interface GoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export function fromGoogle(calendarId: string, e: GoogleEvent): CalendarEvent | null {
  if (e.status === 'cancelled' || !e.start) return null;
  const date = e.start.date;
  const start = e.start.dateTime ? Date.parse(e.start.dateTime) : date ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (!Number.isFinite(start)) return null;
  const allDay = !!date && !e.start.dateTime;
  const end = e.end?.dateTime ? Date.parse(e.end.dateTime) : NaN;
  return {
    id: e.id,
    calendarId,
    title: e.summary ?? '',
    location: e.location ?? '',
    start,
    ...(allDay ? { date } : {}),
    ...(allDay && e.end?.date ? { endDate: e.end.date } : {}),
    ...(!allDay && Number.isFinite(end) ? { end } : {}),
  };
}

/** First UK postcode anywhere in an address, tidied, e.g. "BS1 5LL". */
export function findPostcode(text: string): string | null {
  const m = text.toUpperCase().match(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/);
  return m ? `${m[1]} ${m[2]}` : null;
}

const COUNTRY_WORDS = /^(uk|united kingdom|gb|great britain|england|scotland|wales|northern ireland)$/i;

/**
 * Searches to try, best first, for an address with no postcode, e.g.
 * "Old Mill, 12 High Street, Wells, Somerset, UK" → "Wells", "Somerset", "Old Mill", …
 * Town names usually sit after the street, so later parts go first; house numbers and the
 * country are left out.
 */
export function addressQueries(text: string): string[] {
  const parts = text
    .split(/[,\n]/)
    .map((p) => p.replace(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/gi, '').trim())
    .filter((p) => p.length >= 2 && !COUNTRY_WORDS.test(p));
  const plain = parts.map((p) => p.replace(/^\d+[a-z]?\s+/i, '').trim()).filter((p) => p && !/\d/.test(p));
  const ordered = plain.length > 1 ? [...plain.slice(1), plain[0]] : plain;
  return [...new Set(ordered)];
}

/** When a booking is too far ahead for the forecast: the forecast runs 15 days, including today. */
export const FORECAST_DAYS = 15;
