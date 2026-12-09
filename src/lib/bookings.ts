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
}

export interface Booking {
  id: string;
  client: string;
  location: string;
  start: number;
  date?: string;
}

/** The text after the filter word, without the colon or dash that usually follows it. */
function stripWord(title: string, word: string): string | null {
  const t = title.trim();
  const w = word.trim();
  if (!w) return t;
  if (t.slice(0, w.length).toLowerCase() !== w.toLowerCase()) return null;
  return t.slice(w.length).replace(/^[\s:;\-–—|]+/, '').trim();
}

export function toBookings(events: CalendarEvent[], opts: { calendars: string[]; filter: string; now?: number }): Booking[] {
  const now = opts.now ?? Date.now();
  const todayUtc = new Date(now).toISOString().slice(0, 10);
  const seen = new Set<string>();
  const out: Booking[] = [];
  for (const e of events) {
    if (!opts.calendars.includes(e.calendarId)) continue;
    const location = e.location.trim();
    if (!location) continue;
    const client = stripWord(e.title, opts.filter);
    if (client === null) continue;
    // Today's shoots stay on the list all day; earlier ones drop off.
    if (e.date ? e.date < todayUtc : dayKey(e.start, 'UTC') < todayUtc && e.start < now - 12 * 3600_000) continue;
    // The same event can sit in two ticked calendars.
    const dupe = `${client}|${location}|${e.start}`;
    if (seen.has(dupe)) continue;
    seen.add(dupe);
    out.push({ id: `${e.calendarId}/${e.id}`, client: client || 'Untitled shoot', location, start: e.start, date: e.date });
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
}

export function fromGoogle(calendarId: string, e: GoogleEvent): CalendarEvent | null {
  if (e.status === 'cancelled' || !e.start) return null;
  const date = e.start.date;
  const start = e.start.dateTime ? Date.parse(e.start.dateTime) : date ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (!Number.isFinite(start)) return null;
  return { id: e.id, calendarId, title: e.summary ?? '', location: e.location ?? '', start, ...(date && !e.start.dateTime ? { date } : {}) };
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
