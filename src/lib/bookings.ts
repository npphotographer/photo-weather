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

function isPast(e: CalendarEvent, now: number): boolean {
  const todayUtc = new Date(now).toISOString().slice(0, 10);
  return e.date ? e.date < todayUtc : dayKey(e.start, 'UTC') < todayUtc && e.start < now - 12 * 3600_000;
}

/** Why the list is empty, in counts and a few event titles, so the user can see what to change. */
export interface EmptyReason {
  /** Upcoming events in the ticked calendars. */
  upcoming: number;
  withLocation: number;
  withWord: number;
  /** Titles that start with the word but have no location (they can't get a forecast). */
  wordNoLocation: CalendarEvent[];
  /** Upcoming events with a location whose title doesn't start with the word. */
  otherTitles: CalendarEvent[];
}

export function explainEmpty(events: CalendarEvent[], opts: { calendars: string[]; filter: string; now?: number }): EmptyReason {
  const now = opts.now ?? Date.now();
  const up = events.filter((e) => opts.calendars.includes(e.calendarId) && !isPast(e, now)).sort((a, b) => a.start - b.start);
  const located = up.filter((e) => e.location.trim());
  const worded = up.filter((e) => stripWord(e.title, opts.filter) !== null);
  return {
    upcoming: up.length,
    withLocation: located.length,
    withWord: worded.length,
    wordNoLocation: worded.filter((e) => !e.location.trim()).slice(0, 3),
    otherTitles: located.filter((e) => stripWord(e.title, opts.filter) === null).slice(0, 3),
  };
}

export function toBookings(events: CalendarEvent[], opts: { calendars: string[]; filter: string; now?: number }): Booking[] {
  const now = opts.now ?? Date.now();
  const seen = new Set<string>();
  const out: Booking[] = [];
  for (const e of events) {
    if (!opts.calendars.includes(e.calendarId)) continue;
    const location = e.location.trim();
    if (!location) continue;
    const client = stripWord(e.title, opts.filter);
    if (client === null) continue;
    // Today's shoots stay on the list all day; earlier ones drop off.
    if (isPast(e, now)) continue;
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
