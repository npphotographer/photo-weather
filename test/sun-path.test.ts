/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { arcPieces, onCircle, startTime, sunDay, zonedMidnight } from '../src/lib/sun-path';
import { formatTime } from '../src/lib/time';

const BATH = { lat: 51.38, lon: -2.36 };

test('local midnight is right in winter, summer and on clock-change days', () => {
  assert.equal(zonedMidnight('2026-12-15', 'Europe/London'), Date.UTC(2026, 11, 15));
  assert.equal(zonedMidnight('2026-06-21', 'Europe/London'), Date.UTC(2026, 5, 20, 23));
  assert.equal(zonedMidnight('2026-03-29', 'Europe/London'), Date.UTC(2026, 2, 29));
  assert.equal(zonedMidnight('2026-10-25', 'Europe/London'), Date.UTC(2026, 9, 24, 23));
  assert.equal(zonedMidnight('2026-12-15', 'America/New_York'), Date.UTC(2026, 11, 15, 5));
});

test('winter day in Bath: sun rises south-east, sets south-west, about 15 degrees high', () => {
  const d = sunDay('2026-12-15', 'Europe/London', BATH.lat, BATH.lon);
  assert.ok(d.riseBearing! > 120 && d.riseBearing! < 135, `rise ${d.riseBearing}`);
  assert.ok(d.setBearing! > 225 && d.setBearing! < 240, `set ${d.setBearing}`);
  assert.ok(Math.abs(d.apex.altitude - 15) < 1.5, `apex ${d.apex.altitude}`);
  assert.equal(formatTime(d.from, 'Europe/London'), '07:00');
  assert.equal(formatTime(d.to, 'Europe/London'), '17:00');
});

test('arc has two golden and two blue pieces on a normal day', () => {
  const d = sunDay('2026-12-15', 'Europe/London', BATH.lat, BATH.lon);
  const a = arcPieces(d.points);
  assert.equal(a.up.length, 1);
  assert.equal(a.golden.length, 2);
  assert.equal(a.blue.length, 2);
});

test("slider opens at now when in range, else at the sun's highest", () => {
  const d = sunDay('2026-12-15', 'Europe/London', BATH.lat, BATH.lon);
  assert.equal(startTime(d, d.from + 61 * 60_000), d.from + 60 * 60_000);
  assert.equal(startTime(d, d.to + 3600_000), d.apex.time);
});

test('midsummer far north keeps a whole-day range without breaking', () => {
  const d = sunDay('2026-06-21', 'Europe/Oslo', 78.2, 15.6);
  assert.equal(d.riseBearing, null);
  assert.equal(d.to - d.from, 24 * 3600_000);
});

test('compass points on the circle: north is up, east is right', () => {
  const n = onCircle(0, 10, 50, 50);
  const e = onCircle(90, 10, 50, 50);
  assert.ok(Math.abs(n.x - 50) < 1e-9 && Math.abs(n.y - 40) < 1e-9);
  assert.ok(Math.abs(e.x - 60) < 1e-9 && Math.abs(e.y - 50) < 1e-9);
});

test('map offset: the place sits at the centre, east is right, north is up', async () => {
  const { offsetFromCentre } = await import('../src/ui/map/styles');
  const cam = { latitude: 51.38, longitude: -2.36, zoom: 15 };
  const same = offsetFromCentre({ latitude: 51.38, longitude: -2.36 }, cam);
  assert.ok(Math.abs(same.dx) < 1e-6 && Math.abs(same.dy) < 1e-6);
  const east = offsetFromCentre({ latitude: 51.38, longitude: -2.35 }, cam);
  const north = offsetFromCentre({ latitude: 51.39, longitude: -2.36 }, cam);
  // 0.01° of longitude at zoom 15 is 512 * 2^15 / 36000 ≈ 466 px.
  assert.ok(Math.abs(east.dx - 466) < 1 && Math.abs(east.dy) < 1e-6, `east ${east.dx}`);
  assert.ok(north.dy < -700 && Math.abs(north.dx) < 1e-6, `north ${north.dy}`);
});
