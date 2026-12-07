/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildOpenMeteoUrl, parseOpenMeteo } from '../src/lib/providers/open-meteo';
import { bestSlots, scoreForecast, scoreHour } from '../src/lib/score';
import { dayLight, sunPosition } from '../src/lib/sun';
import { dayKey, formatTime } from '../src/lib/time';
import type { HourlyPoint } from '../src/lib/types';

const LONDON = { lat: 51.5072, lon: -0.1276 };
// 21 June 2026, 12:00 UTC (13:00 BST): sun high in the south.
const MIDSUMMER_NOON = Date.UTC(2026, 5, 21, 12);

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
    temperature: 18,
    ...over,
  };
}

test('URL asks only for CC BY models and never best_match or Met Office', () => {
  const url = buildOpenMeteoUrl(51.5, -0.12);
  assert.match(url, /models=icon_seamless%2Cecmwf_ifs/);
  assert.doesNotMatch(url, /ukmo|best_match/);
  assert.match(url, /forecast_days=15/);
});

test('parser prefers ICON and falls back to ECMWF when ICON runs out', () => {
  const f = parseOpenMeteo({
    latitude: 51.5,
    longitude: -0.12,
    timezone: 'Europe/London',
    hourly: {
      time: [1, 2],
      cloud_cover_low_icon_seamless: [10, null],
      cloud_cover_low_ecmwf_ifs: [90, 40],
      cloud_cover_mid_icon_seamless: [0, null],
      cloud_cover_mid_ecmwf_ifs: [0, 5],
      cloud_cover_high_icon_seamless: [0, null],
      cloud_cover_high_ecmwf_ifs: [0, 6],
    },
  });
  assert.equal(f.hours.length, 2);
  assert.equal(f.hours[0].cloudLow, 10);
  assert.equal(f.hours[1].cloudLow, 40);
  assert.equal(f.hours[1].time, 2000);
});

test('sun is high and to the south at midsummer noon in London', () => {
  const s = sunPosition(MIDSUMMER_NOON, LONDON.lat, LONDON.lon);
  assert.ok(s.altitude > 55 && s.altitude < 65, `altitude ${s.altitude}`);
  assert.ok(s.azimuth > 160 && s.azimuth < 200, `azimuth ${s.azimuth}`);
  const d = dayLight(MIDSUMMER_NOON, LONDON.lat, LONDON.lon);
  assert.ok(d.sunrise! < d.sunset!);
  assert.ok(d.eveningGolden[0]! < d.eveningBlue[0]!);
});

test('clear, calm midday scores high for direct sun', () => {
  const s = scoreHour(hour(MIDSUMMER_NOON), [], 'direct-sun', LONDON.lat, LONDON.lon, MIDSUMMER_NOON);
  assert.ok(s.score !== null && s.score >= 9, `score ${s.score}`);
  assert.ok(s.reasons.some((r) => r.text === 'Clear sky'));
});

test('heavy rain and low cloud drag the score down, with reasons', () => {
  const s = scoreHour(
    hour(MIDSUMMER_NOON, { cloudLow: 90, cloudTotal: 95, precipitation: 2, precipProbability: 90 }),
    [],
    'direct-sun',
    LONDON.lat,
    LONDON.lon,
    MIDSUMMER_NOON,
  );
  assert.ok(s.score !== null && s.score < 1, `score ${s.score}`);
  assert.ok(s.reasons.some((r) => r.impact === 'bad' && r.text.startsWith('Rain')));
});

test('overcast suits soft light; clear sky does not', () => {
  const overcast = scoreHour(hour(MIDSUMMER_NOON, { cloudLow: 60, cloudMid: 80, cloudTotal: 95 }), [], 'soft', LONDON.lat, LONDON.lon, MIDSUMMER_NOON);
  const clear = scoreHour(hour(MIDSUMMER_NOON), [], 'soft', LONDON.lat, LONDON.lon, MIDSUMMER_NOON);
  assert.ok((overcast.score ?? 0) > 8);
  assert.ok((clear.score ?? 10) < 1);
});

test('twilight goal is not possible at midday', () => {
  const s = scoreHour(hour(MIDSUMMER_NOON), [], 'twilight', LONDON.lat, LONDON.lon, MIDSUMMER_NOON);
  assert.equal(s.score, null);
});

test('twilight scores in the hour after sunset', () => {
  const sunset = dayLight(MIDSUMMER_NOON, LONDON.lat, LONDON.lon).sunset!.getTime();
  const t = Math.floor((sunset + 20 * 60_000) / 3600_000) * 3600_000;
  const s = scoreHour(hour(t), [], 'twilight', LONDON.lat, LONDON.lon, MIDSUMMER_NOON);
  assert.ok(s.score !== null && s.score > 8, `score ${s.score}`);
});

test('best slots are spaced apart and sorted best first', () => {
  const hours = Array.from({ length: 24 }, (_, i) => hour(Date.UTC(2026, 5, 21, i)));
  const scores = scoreForecast(hours, 'direct-sun', LONDON.lat, LONDON.lon, Date.UTC(2026, 5, 21, 0));
  const best = bestSlots(scores, 3, 3);
  assert.equal(best.length, 3);
  for (let i = 1; i < best.length; i++) {
    assert.ok((best[i - 1].score ?? 0) >= (best[i].score ?? 0) * 0.85);
    for (let j = 0; j < i; j++) assert.ok(Math.abs(best[i].time - best[j].time) >= 3 * 3600_000);
  }
});

test('times are shown in the location time zone', () => {
  assert.equal(formatTime(MIDSUMMER_NOON, 'Europe/London'), '13:00');
  assert.equal(formatTime(MIDSUMMER_NOON, 'America/New_York'), '08:00');
  assert.equal(dayKey(Date.UTC(2026, 5, 21, 23, 30), 'Europe/London'), '2026-06-22');
});

test('a near-term slot outranks a slightly better one two weeks out', () => {
  const now = Date.UTC(2026, 5, 21, 0);
  const soon = hour(Date.UTC(2026, 5, 21, 12), { cloudHigh: 10 });
  const far = hour(Date.UTC(2026, 6, 3, 12));
  const scores = scoreForecast([soon, far], 'direct-sun', LONDON.lat, LONDON.lon, now);
  assert.equal(bestSlots(scores, 1)[0].time, soon.time);
});
