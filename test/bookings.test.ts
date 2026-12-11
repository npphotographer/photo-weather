/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { weatherFor } from '../src/lib/booking-weather';
import { addressQueries, explainEmpty, findPostcode, fromGoogle, toBookings, type CalendarEvent } from '../src/lib/bookings';
import type { HourlyPoint } from '../src/lib/types';

const NOW = Date.UTC(2026, 11, 9, 15);
const ev = (id: string, title: string, location: string, start: number, calendarId = 'work', date?: string): CalendarEvent => ({
  id,
  calendarId,
  title,
  location,
  start,
  ...(date ? { date } : {}),
});

test('bookings: ticked calendars, events with a location, filter word stripped', () => {
  const events = [
    ev('a', 'JOB: Smith', 'Bristol BS1 5LL', Date.UTC(2026, 11, 11, 9)),
    ev('b', 'job - Jones', 'Bath', Date.UTC(2026, 11, 10, 9)),
    ev('c', 'Dentist', 'Bath', Date.UTC(2026, 11, 10, 14)),
    ev('d', 'JOB: No place', '  ', Date.UTC(2026, 11, 10, 9)),
    ev('e', 'JOB: Family', 'Wells', Date.UTC(2026, 11, 10, 9), 'home'),
    ev('f', 'JOB: Old', 'Wells', Date.UTC(2026, 11, 1, 9)),
  ];
  const list = toBookings(events, { calendars: ['work'], filter: 'JOB', now: NOW });
  assert.deepEqual(
    list.map((b) => b.client),
    ['Jones', 'Smith'],
  );
  // No filter word: every event with a location, named by its title.
  const all = toBookings(events, { calendars: ['work', 'home'], filter: '', now: NOW });
  assert.deepEqual(
    all.map((b) => b.client),
    ['job - Jones', 'JOB: Family', 'Dentist', 'JOB: Smith'],
  );
});

test('bookings: a shoot leaves the list once it is over', () => {
  const at = (h: number) => Date.UTC(2026, 11, 9, h); // NOW is 15:00
  const timed = (id: string, start: number, end?: number) => ({ ...ev(id, id, 'Bath', start), ...(end ? { end } : {}) });
  const list = toBookings(
    [
      timed('running', at(13), at(17)), // still going
      timed('done', at(9), at(12)), // ended
      timed('no-end-recent', at(14) + 30 * 60_000), // no end: counts as one hour
      timed('no-end-old', at(13)),
      { ...ev('today-all-day', 'today-all-day', 'Bath', Date.UTC(2026, 11, 9), 'work', '2026-12-09'), endDate: '2026-12-10' },
      { ...ev('yesterday', 'yesterday', 'Bath', Date.UTC(2026, 11, 8), 'work', '2026-12-08'), endDate: '2026-12-09' },
      { ...ev('two-days', 'two-days', 'Bath', Date.UTC(2026, 11, 8), 'work', '2026-12-08'), endDate: '2026-12-10' },
    ],
    { calendars: ['work'], filter: '', now: NOW },
  );
  assert.deepEqual(list.map((b) => b.client).sort(), ['no-end-recent', 'running', 'today-all-day', 'two-days']);
});

test('bookings: shoots removed by the user stay off the list', () => {
  const at = Date.UTC(2026, 11, 11, 9);
  const events = [ev('a', 'JOB: Smith', 'Bath', at), ev('b', 'JOB: Jones', 'Bath', at + 1)];
  const list = toBookings(events, { calendars: ['work'], filter: 'JOB', hidden: ['work/a'], now: NOW });
  assert.deepEqual(list.map((b) => b.client), ['Jones']);
  assert.equal(explainEmpty(events, { calendars: ['work'], filter: 'JOB', hidden: ['work/a', 'work/b'], now: NOW }).removed, 2);
});

test('Google events: timed, all-day and cancelled', () => {
  assert.deepEqual(fromGoogle('w', { id: '1', summary: 'JOB: A', location: 'Bath', start: { dateTime: '2026-12-10T09:00:00Z' } }), {
    id: '1',
    calendarId: 'w',
    title: 'JOB: A',
    location: 'Bath',
    start: Date.UTC(2026, 11, 10, 9),
  });
  assert.equal(fromGoogle('w', { id: '2', start: { date: '2026-12-12' } })?.date, '2026-12-12');
  assert.equal(fromGoogle('w', { id: '3', status: 'cancelled', start: { date: '2026-12-12' } }), null);
});

test('addresses: postcode first, then town names', () => {
  assert.equal(findPostcode('12 Market Place, Wells ba52pa, UK'), 'BA5 2PA');
  assert.equal(findPostcode('Old Mill, Wells'), null);
  assert.deepEqual(addressQueries('Old Mill, 12 High Street, Wells, Somerset, United Kingdom'), ['High Street', 'Wells', 'Somerset', 'Old Mill']);
  assert.deepEqual(addressQueries('Salisbury'), ['Salisbury']);
});

function hour(time: number, over: Partial<HourlyPoint> = {}): HourlyPoint {
  return {
    time,
    cloudLow: 0,
    cloudMid: 0,
    cloudHigh: 0,
    cloudTotal: 0,
    precipProbability: 0,
    precipitation: 0,
    windSpeed: 5,
    windGust: 10,
    visibility: 30000,
    temperature: 8,
    ...over,
  };
}

test('booking light: the hour the shoot starts, all-day = best light, too far ahead', () => {
  const start = Date.UTC(2026, 11, 9, 0);
  const hours: HourlyPoint[] = [];
  for (let i = 0; i < 15 * 24; i++) hours.push(hour(start + i * 3600_000, i % 24 === 9 ? { cloudLow: 100, cloudTotal: 100, precipitation: 3, precipProbability: 90 } : {}));
  const f = { providerId: 'x', latitude: 51.38, longitude: -2.36, timezone: 'Europe/London', fetchedAt: NOW, hours };
  const place = { name: 'Bath', detail: '', latitude: 51.38, longitude: -2.36 };

  const wet = weatherFor({ id: '1', client: 'A', location: 'Bath', start: Date.UTC(2026, 11, 11, 9, 30) }, place, f, NOW);
  assert.equal(wet.status, 'ok');
  if (wet.status === 'ok') {
    assert.equal(wet.hour.time, Date.UTC(2026, 11, 11, 9));
    assert.equal(wet.hour.band, 'red');
  }
  const allDay = weatherFor({ id: '2', client: 'B', location: 'Bath', start: Date.UTC(2026, 11, 11), date: '2026-12-11' }, place, f, NOW);
  assert.equal(allDay.status, 'ok');
  if (allDay.status === 'ok') assert.notEqual(allDay.hour.time, Date.UTC(2026, 11, 11, 9));

  const later = weatherFor({ id: '3', client: 'C', location: 'Bath', start: Date.UTC(2027, 0, 5, 10) }, place, f, NOW);
  assert.equal(later.status, 'later');
  if (later.status === 'later') assert.equal(new Date(later.from).toISOString().slice(0, 10), '2026-12-22');
});

import { parseIcs, tidyIcalUrl } from '../src/lib/ical';

test('iCal link: webcal and spaces tidied, junk refused', () => {
  assert.equal(tidyIcalUrl(' webcal://calendar.google.com/calendar/ical/x/basic.ics '), 'https://calendar.google.com/calendar/ical/x/basic.ics');
  assert.equal(tidyIcalUrl('hello'), null);
});

test('iCal: timed (UTC and zoned), all-day, folded lines, escapes, cancelled, alarms', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'X-WR-CALNAME:Work',
    'X-WR-TIMEZONE:Europe/London',
    'BEGIN:VEVENT',
    'UID:a',
    'DTSTART:20261210T090000Z',
    'SUMMARY:JOB: Smith',
    'LOCATION:Wapping Wharf\\, Bristol BS1 5LL',
    'BEGIN:VALARM',
    'SUMMARY:Reminder',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:b',
    'DTSTART;TZID=Europe/London:20260701T093000',
    'SUMMARY:JOB: Summer',
    'LOCATION:Bath',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:c',
    'DTSTART;VALUE=DATE:20261212',
    'SUMMARY:JOB: All day with a very long name that Google folds on',
    '  to the next line',
    'LOCATION:Wells',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:d',
    'STATUS:CANCELLED',
    'DTSTART:20261211T090000Z',
    'SUMMARY:JOB: Gone',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'UID:e',
    'DTSTART:20261210T120000',
    'SUMMARY:Floating',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const cal = parseIcs(ics, 'ical', { from: Date.UTC(2026, 0, 1), to: Date.UTC(2027, 0, 1) });
  assert.equal(cal.name, 'Work');
  const by = Object.fromEntries(cal.events.map((e) => [e.id, e]));
  assert.equal(by.a.start, Date.UTC(2026, 11, 10, 9));
  assert.equal(by.a.location, 'Wapping Wharf, Bristol BS1 5LL');
  assert.equal(by.a.title, 'JOB: Smith');
  // 09:30 British Summer Time = 08:30 UTC.
  assert.equal(by.b.start, Date.UTC(2026, 6, 1, 8, 30));
  assert.equal(by.c.date, '2026-12-12');
  assert.equal(by.c.title, 'JOB: All day with a very long name that Google folds on to the next line');
  assert.equal(by.d, undefined);
  assert.equal(by.e.start, Date.UTC(2026, 11, 10, 12));
  // Outside the window: left out.
  assert.equal(parseIcs(ics, 'ical', { from: Date.UTC(2026, 11, 11), to: Date.UTC(2027, 0, 1) }).events.length, 1);
});

test('filter word: brackets, emoji and case before the word', () => {
  const at = Date.UTC(2026, 11, 11, 9);
  const list = toBookings(
    [ev('a', '[JOB] Smith', 'Bath', at), ev('b', '📷 Job: Jones', 'Bath', at + 1), ev('c', 'Jobcentre visit', 'Bath', at + 2), ev('d', 'Other', 'Bath', at + 3)],
    { calendars: ['work'], filter: 'JOB:', now: NOW },
  );
  assert.deepEqual(
    list.map((b) => b.client),
    ['Smith', 'Jones'],
  );
});

test('empty list explained: counts, word with no location, other titles', () => {
  const at = Date.UTC(2026, 11, 11, 9);
  const r = explainEmpty(
    [ev('a', 'JOB: Smith', '', at), ev('b', 'Shoot Jones', 'Bath', at + 1), ev('c', 'JOB: Old', 'Bath', Date.UTC(2026, 10, 1)), ev('d', 'JOB: Home', 'Bath', at, 'home')],
    { calendars: ['work'], filter: 'JOB', now: NOW },
  );
  assert.equal(r.upcoming, 2);
  assert.equal(r.withLocation, 1);
  assert.equal(r.withWord, 1);
  assert.deepEqual(r.wordNoLocation.map((e) => e.id), ['a']);
  assert.deepEqual(r.otherTitles.map((e) => e.id), ['b']);
});

test('Google iCal file: shoots come through with the word "JOB"', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'PRODID:-//Google Inc//Google Calendar 70.9054//EN',
    'X-WR-CALNAME:Shoots',
    'X-WR-TIMEZONE:Europe/London',
    'BEGIN:VTIMEZONE',
    'TZID:Europe/London',
    'BEGIN:STANDARD',
    'DTSTART:19701025T020000',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    'DTSTART:20261215T090000Z',
    'DTEND:20261215T120000Z',
    'UID:a@google.com',
    'LOCATION:12 High St\\, Wells BA5 2PA\\, U',
    ' K',
    'SUMMARY:JOB: Smith',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART;TZID=Europe/London:20261216T090000',
    'UID:b@google.com',
    'LOCATION:Bath',
    'SUMMARY:JOB: Jones',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    'DTSTART:20250101T090000Z',
    'UID:old@google.com',
    'SUMMARY:JOB: Long ago',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const cal = parseIcs(ics, 'ical', { from: NOW - 86400_000, to: NOW + 60 * 86400_000 });
  assert.equal(cal.total, 3);
  assert.equal(cal.events[0].end, Date.UTC(2026, 11, 15, 12));
  const list = toBookings(cal.events, { calendars: ['ical'], filter: 'JOB', now: NOW });
  assert.deepEqual(
    list.map((b) => [b.client, b.location]),
    [
      ['Smith', '12 High St, Wells BA5 2PA, UK'],
      ['Jones', 'Bath'],
    ],
  );
});
