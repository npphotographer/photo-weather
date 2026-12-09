/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildCloudUrl, cloudProp, cloudShapes, gridFor, MAX_STEPS, parseCloudReply, UK_BOUNDS, type PointCloud } from '../src/lib/cloud-grid';

test('grid stays at or under 15 x 15 points and snaps to fixed steps', () => {
  for (const b of [UK_BOUNDS, [-2.6, 51.2, -2.1, 51.5] as const, [-3.5, 50.5, -1, 52.5] as const]) {
    const g = gridFor([...b] as [number, number, number, number]);
    assert.ok(g.lats.length <= MAX_STEPS + 3, `lats ${g.lats.length}`);
    assert.ok(g.lons.length <= MAX_STEPS + 3, `lons ${g.lons.length}`);
    assert.ok(g.lats[0] <= b[1] && g.lats[g.lats.length - 1] >= b[3]);
    assert.ok(g.lons[0] <= b[0] && g.lons[g.lons.length - 1] >= b[2]);
    for (const lat of g.lats) assert.ok(Math.abs(lat / g.latStep - Math.round(lat / g.latStep)) < 1e-6);
  }
  // Panning a little keeps the same points where the views overlap, so they come from the cache.
  const a = gridFor([-3, 51, -2, 51.6]);
  const b = gridFor([-2.9, 51.05, -1.9, 51.65]);
  assert.equal(a.latStep, b.latStep);
  assert.ok(a.lats.filter((x) => b.lats.includes(x)).length >= a.lats.length - 2);
});

test('cloud request asks only for the CC BY models and the one day', () => {
  const url = new URL(buildCloudUrl([{ lat: 51.4, lon: -2.4 }, { lat: 51.5, lon: -2.3 }], '2026-12-15', 'Europe/London'));
  assert.equal(url.searchParams.get('latitude'), '51.4,51.5');
  assert.equal(url.searchParams.get('longitude'), '-2.4,-2.3');
  assert.equal(url.searchParams.get('models'), 'icon_seamless,ecmwf_ifs');
  assert.equal(url.searchParams.get('start_date'), '2026-12-15');
  assert.equal(url.searchParams.get('end_date'), '2026-12-15');
  assert.equal(url.searchParams.get('hourly'), 'cloud_cover_low,cloud_cover_mid,cloud_cover_high');
});

test('parses multi-point replies, preferring ICON then ECMWF, by hour of the day', () => {
  const midnight = Date.UTC(2026, 11, 15);
  const time = Array.from({ length: 24 }, (_, h) => (midnight + h * 3600_000) / 1000);
  const reply = (low: number | null) => ({
    hourly: {
      time,
      cloud_cover_low_icon_seamless: time.map(() => low),
      cloud_cover_low_ecmwf_ifs: time.map(() => 40),
      cloud_cover_mid_icon_seamless: time.map((_, h) => h),
      cloud_cover_high_ecmwf_ifs: time.map(() => 90),
    },
  });
  const [a, b] = parseCloudReply([reply(10), reply(null)], midnight);
  assert.equal(a.low[5], 10);
  assert.equal(b.low[5], 40);
  assert.equal(a.mid[13], 13);
  assert.equal(a.high[0], 90);
  // A single point comes back as an object, not a list.
  assert.equal(parseCloudReply(reply(7), midnight)[0].low[23], 7);
});

test('cloud shapes blend between points and carry every hour', () => {
  const g = gridFor([0, 0, 0.1, 0.1]);
  const full = (v: number): PointCloud => ({ low: Array(24).fill(v), mid: Array(24).fill(0), high: Array(24).fill(null) });
  const fc = cloudShapes(g, (lat) => full(lat === 0 ? 0 : 100));
  assert.ok(fc.features.length > 0);
  const values = fc.features.map((f) => f.properties![cloudProp('low', 10)] as number);
  assert.ok(values.some((v) => v > 0 && v < 100), 'blended values between the points');
  assert.equal(fc.features[0].properties![cloudProp('high', 3)], undefined);
  // Fully clear sky gives no shapes at all.
  assert.equal(cloudShapes(g, () => full(0)).features.length, 0);
});
