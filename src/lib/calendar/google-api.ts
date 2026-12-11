/**
 * Google Calendar API, read only. Scopes: calendar list (to tick which calendars hold shoots)
 * and events (to read the shoots). The app never writes to the calendar.
 */
import { fromGoogle, type CalendarEvent, type GoogleEvent } from '../bookings';

export const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
];

const API = 'https://www.googleapis.com/calendar/v3';

export class AuthExpired extends Error {}

async function get<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) throw new AuthExpired('Google sign-in has expired');
  if (!res.ok) throw new Error(`Google Calendar answered ${res.status}`);
  return (await res.json()) as T;
}

export interface CalendarInfo {
  id: string;
  name: string;
  primary: boolean;
}

export async function listCalendars(token: string): Promise<CalendarInfo[]> {
  const j = await get<{ items?: { id: string; summary?: string; summaryOverride?: string; primary?: boolean }[] }>(
    `${API}/users/me/calendarList?maxResults=250`,
    token,
  );
  return (j.items ?? [])
    .map((c) => ({ id: c.id, name: c.summaryOverride ?? c.summary ?? c.id, primary: !!c.primary }))
    .sort((a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name));
}

/** Upcoming events (repeating events expanded), from the start of today for `days` days. */
export async function listEvents(token: string, calendarId: string, days = 60, now = Date.now()): Promise<CalendarEvent[]> {
  const from = new Date(now - 24 * 3600_000).toISOString();
  const to = new Date(now + days * 24 * 3600_000).toISOString();
  const out: CalendarEvent[] = [];
  let page: string | undefined;
  do {
    const q = new URLSearchParams({
      timeMin: from,
      timeMax: to,
      singleEvents: 'true',
      orderBy: 'startTime',
      maxResults: '250',
      fields: 'nextPageToken,items(id,status,summary,location,start,end)',
      ...(page ? { pageToken: page } : {}),
    });
    const j = await get<{ items?: GoogleEvent[]; nextPageToken?: string }>(
      `${API}/calendars/${encodeURIComponent(calendarId)}/events?${q}`,
      token,
    );
    for (const e of j.items ?? []) {
      const ev = fromGoogle(calendarId, e);
      if (ev) out.push(ev);
    }
    page = j.nextPageToken;
  } while (page && out.length < 2000);
  return out;
}
