/**
 * Reading a calendar from its private iCal link (e.g. Google Calendar's "Secret address in
 * iCal format"). No sign-in: the link itself gives read-only access, so it is kept on the
 * device only and treated like a password.
 */
import type { CalendarEvent } from './bookings';

/** webcal:// links are https underneath; spaces from copying are removed. */
export function tidyIcalUrl(raw: string): string | null {
  const s = raw.trim().replace(/\s+/g, '').replace(/^webcals?:\/\//i, 'https://');
  if (!/^https:\/\/[^/]+\/.+/i.test(s)) return null;
  return s;
}

/** Where a link points (its website only), so the secret part is never shown. */
export function linkHint(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'a calendar link';
  }
}

/** Offset of a time zone from UTC at a moment, in ms (e.g. +3600000 for London in summer). */
function zoneOffset(utc: number, timeZone: string): number {
  try {
    const f = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const p: Record<string, number> = {};
    for (const x of f.formatToParts(new Date(utc))) p[x.type] = Number(x.value);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - utc;
  } catch {
    return 0;
  }
}

/** Wall-clock time in a zone → ms since epoch. */
export function zonedTime(y: number, mo: number, d: number, h: number, mi: number, s: number, timeZone: string): number {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const first = guess - zoneOffset(guess, timeZone);
  return guess - zoneOffset(first, timeZone);
}

function unescapeText(v: string): string {
  return v.replace(/\\n/gi, ', ').replace(/\\([,;\\])/g, '$1').trim();
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

function parseLine(line: string): Prop | null {
  // NAME;PARAM=x;PARAM2="y":value (the value may itself contain colons)
  let i = 0;
  let quoted = false;
  for (; i < line.length; i++) {
    const c = line[i];
    if (c === '"') quoted = !quoted;
    else if (c === ':' && !quoted) break;
  }
  if (i >= line.length) return null;
  const [name, ...rest] = line.slice(0, i).split(';');
  const params: Record<string, string> = {};
  for (const r of rest) {
    const eq = r.indexOf('=');
    if (eq > 0) params[r.slice(0, eq).toUpperCase()] = r.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(i + 1) };
}

/** DTSTART (or DTEND) → { start, date? }, in UTC, the named zone, or (floating) the calendar's own zone. */
function parseStart(p: Prop, calZone: string): { start: number; date?: string } | null {
  const v = p.value.trim();
  const d = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (d || p.params.VALUE === 'DATE') {
    if (!d) return null;
    const date = `${d[1]}-${d[2]}-${d[3]}`;
    return { start: Date.parse(`${date}T00:00:00Z`), date };
  }
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  const [y, mo, da, h, mi, s] = m.slice(1, 7).map(Number);
  if (m[7] === 'Z') return { start: Date.UTC(y, mo - 1, da, h, mi, s) };
  return { start: zonedTime(y, mo, da, h, mi, s, p.params.TZID || calZone) };
}

export interface IcalCalendar {
  name: string | null;
  events: CalendarEvent[];
  /** Every event in the file, whatever its date (shows the link held something). */
  total: number;
}

/**
 * Events from an .ics file that start between `from` and `to`. Repeating events count once,
 * at their first date (shoots are one-off bookings).
 */
export function parseIcs(text: string, calendarId: string, opts: { from: number; to: number; zone?: string }): IcalCalendar {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  let name: string | null = null;
  let calZone = opts.zone ?? 'Europe/London';
  const events: CalendarEvent[] = [];
  let cur: Prop[] | null = null;
  let depth = 0; // nested blocks inside an event (alarms)
  let total = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    if (line === 'BEGIN:VEVENT') {
      cur = [];
      depth = 0;
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur) {
        total++;
        const get = (n: string) => cur!.find((p) => p.name === n);
        const start = get('DTSTART');
        const when = start ? parseStart(start, calZone) : null;
        const endProp = get('DTEND');
        const until = endProp ? parseStart(endProp, calZone) : null;
        const status = get('STATUS')?.value.toUpperCase();
        if (when && status !== 'CANCELLED' && when.start >= opts.from && when.start <= opts.to) {
          const uid = get('UID')?.value ?? `${when.start}`;
          const rid = get('RECURRENCE-ID')?.value;
          events.push({
            id: rid ? `${uid}/${rid}` : uid,
            calendarId,
            title: unescapeText(get('SUMMARY')?.value ?? ''),
            location: unescapeText(get('LOCATION')?.value ?? ''),
            ...when,
            ...(until && when.date && until.date ? { endDate: until.date } : {}),
            ...(until && !when.date && !until.date ? { end: until.start } : {}),
          });
        }
      }
      cur = null;
      continue;
    }
    if (cur) {
      if (line.startsWith('BEGIN:')) depth++;
      else if (line.startsWith('END:')) depth--;
      else if (depth === 0) {
        const p = parseLine(line);
        if (p) cur.push(p);
      }
      continue;
    }
    const p = parseLine(line);
    if (p?.name === 'X-WR-CALNAME') name = unescapeText(p.value);
    if (p?.name === 'X-WR-TIMEZONE' && !opts.zone) calZone = p.value.trim();
  }
  return { name, events, total };
}

/** Downloads and reads a calendar link. Browsers may refuse (see `BrowserBlocked`). */
export class BrowserBlocked extends Error {}

export async function fetchIcal(url: string, days = 60, now = Date.now()): Promise<IcalCalendar> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'text/calendar' } });
  } catch (e) {
    // In a browser, a calendar server that doesn't allow other websites to read it fails here.
    if (typeof document !== 'undefined') throw new BrowserBlocked('The browser was not allowed to read this link');
    throw e;
  }
  if (res.status === 404 || res.status === 403 || res.status === 401) throw new Error('the link was not found; it may have been reset');
  if (!res.ok) throw new Error(`the calendar answered ${res.status}`);
  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error("that link isn't an iCal calendar");
  return parseIcs(text, 'ical', { from: now - 24 * 3600_000, to: now + days * 24 * 3600_000 });
}
