/**
 * Calendar connection, shared by My bookings and Settings. Opt-in: nothing touches Google until
 * the user taps Connect. Kept on the device only: which calendars hold shoots, the filter word,
 * and the last copy of upcoming events (so the list shows straight away).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { CalendarEvent } from '@/lib/bookings';
import { AuthExpired, listCalendars, listEvents, type CalendarInfo } from '@/lib/calendar/google-api';
import { googleAuthReady, googleConnect, googleDisconnect, googleToken } from '@/lib/calendar/google-auth';

export interface CalendarState {
  loaded: boolean;
  connected: boolean;
  email: string | null;
  calendars: CalendarInfo[];
  /** Ids of the calendars that hold shoots. */
  selected: string[];
  /** Optional word that shoot titles start with, e.g. "JOB:". */
  filter: string;
  events: CalendarEvent[];
  updatedAt: number | null;
  busy: boolean;
  note: string | null;
  /** Sample bookings (browser preview with ?demo=1), never saved. */
  demo: boolean;
}

const KEY = 'pw.calendar.v1';
let state: CalendarState = {
  loaded: false,
  connected: false,
  email: null,
  calendars: [],
  selected: [],
  filter: '',
  events: [],
  updatedAt: null,
  busy: false,
  note: null,
  demo: false,
};
const listeners = new Set<() => void>();

function set(patch: Partial<CalendarState>, persist = true) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (persist && !state.demo) {
    const { connected, email, calendars, selected, filter, events, updatedAt } = state;
    AsyncStorage.setItem(KEY, JSON.stringify({ connected, email, calendars, selected, filter, events, updatedAt })).catch(() => {});
  }
}

let started = false;
async function load() {
  if (started) return;
  started = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw && !state.demo) set({ ...(JSON.parse(raw) as Partial<CalendarState>), loaded: true }, false);
    else set({ loaded: true }, false);
  } catch {
    set({ loaded: true }, false);
  }
}

export function useCalendar(): CalendarState {
  load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export const calendarReady = googleAuthReady;

async function fetchAll(token: string) {
  const calendars = await listCalendars(token);
  // First time: tick the main calendar. Drop ticks for calendars that have gone.
  const ids = new Set(calendars.map((c) => c.id));
  let selected = state.selected.filter((id) => ids.has(id));
  if (!state.selected.length) selected = calendars.filter((c) => c.primary).map((c) => c.id);
  const lists = await Promise.all(selected.map((id) => listEvents(token, id)));
  set({ calendars, selected, events: lists.flat(), updatedAt: Date.now(), note: null });
}

/** Reads calendars and events again. `interactive` = the user tapped, so Google may show a window. */
export async function refreshCalendar(interactive: boolean): Promise<void> {
  if (!state.connected || state.demo || state.busy) return;
  set({ busy: true }, false);
  try {
    let token = await googleToken(interactive);
    if (!token) {
      set({ note: interactive ? 'Google sign-in was closed. Showing your last copy of the calendar.' : null });
      return;
    }
    try {
      await fetchAll(token);
    } catch (e) {
      if (!(e instanceof AuthExpired)) throw e;
      token = await googleToken(interactive, true);
      if (!token) throw e;
      await fetchAll(token);
    }
  } catch (e) {
    set({ note: `Couldn't read Google Calendar (${(e as Error).message}). Showing your last copy.` });
  } finally {
    set({ busy: false }, false);
  }
}

export async function connectCalendar(): Promise<void> {
  if (state.busy) return;
  set({ busy: true, note: null }, false);
  try {
    const r = await googleConnect();
    if (!r) {
      set({ busy: false }, false);
      return;
    }
    set({ connected: true, email: r.email, busy: false });
    await refreshCalendar(true);
  } catch (e) {
    set({ busy: false, note: `Couldn't connect Google Calendar (${(e as Error).message}).` }, false);
  }
}

/** Disconnects and forgets everything read from the calendar. */
export async function disconnectCalendar(): Promise<void> {
  if (state.demo) {
    set({ demo: false, connected: false, events: [], calendars: [], selected: [] }, false);
    return;
  }
  await googleDisconnect().catch(() => {});
  set({ connected: false, email: null, calendars: [], selected: [], events: [], updatedAt: null, note: null });
}

export async function setCalendarSelected(id: string, on: boolean): Promise<void> {
  const selected = on ? [...new Set([...state.selected, id])] : state.selected.filter((x) => x !== id);
  set({ selected });
  // Events for a newly ticked calendar are read now; unticked ones just stop showing.
  if (on && !state.demo) await refreshCalendar(false);
}

export function setCalendarFilter(filter: string): void {
  set({ filter });
}

/** Browser preview with sample shoots, so the screen can be seen before Google is set up. */
export function startDemo(now = Date.now()): void {
  const day = (d: number, h: number, m = 0) => {
    const x = new Date(now);
    x.setDate(x.getDate() + d);
    x.setHours(h, m, 0, 0);
    return x.getTime();
  };
  const ev = (id: string, title: string, location: string, start: number): CalendarEvent => ({ id, calendarId: 'demo', title, location, start });
  set(
    {
      loaded: true,
      demo: true,
      connected: true,
      email: 'sample bookings',
      calendars: [
        { id: 'demo', name: 'Work', primary: true },
        { id: 'demo-home', name: 'Family', primary: false },
      ],
      selected: ['demo'],
      filter: 'JOB:',
      events: [
        ev('1', 'JOB: Harbour View Architects', 'Wapping Wharf, Bristol BS1 5LL', day(1, 9)),
        ev('2', 'JOB: Mendip Homes', '12 Market Place, Wells BA5 2PA', day(2, 10, 30)),
        ev('3', 'Dentist', 'Bath BA1 1LT', day(3, 15)),
        ev('4', 'JOB: Avon Interiors', 'Milsom Street, Bath BA1 1LT', day(5, 13)),
        ev('5', 'JOB: Clifton Estates', 'Clifton, Bristol BS8 3JH', day(7, 8, 30)),
        ev('6', 'JOB: Studio North', 'Salisbury SP1 2EF', day(20, 11)),
        ev('7', 'JOB: Planning call', '', day(4, 14)),
      ],
      updatedAt: now,
      note: null,
      busy: false,
    },
    false,
  );
}
