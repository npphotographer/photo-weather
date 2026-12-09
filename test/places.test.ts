/// <reference types="node" />
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { postcodeKind, searchPlaces, tidyPostcode } from '../src/lib/geocode';
import { formatTemp, formatWind } from '../src/lib/units';
import { temperatureLine, windLine } from '../src/lib/describe';
import { moveItem } from '../src/lib/reorder';
import type { SavedLocation } from '../src/lib/types';
import { favouritesFirst, toggleFavourite } from '../src/lib/favourites';
import { sunPathShapes } from '../src/lib/sun-path-geo';
import { sunDay } from '../src/lib/sun-path';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function mockFetch(routes: Record<string, unknown>) {
  const calls: string[] = [];
  globalThis.fetch = (async (url: string) => {
    calls.push(String(url));
    const key = Object.keys(routes).find((k) => String(url).includes(k));
    if (!key) return new Response('{}', { status: 404 });
    const body = routes[key];
    if (body instanceof Error) throw body;
    return new Response(JSON.stringify(body), { status: 200 });
  }) as typeof fetch;
  return calls;
}

test('postcode detection', () => {
  assert.equal(postcodeKind('BA1 1LZ'), 'full');
  assert.equal(postcodeKind('ba11lz'), 'full');
  assert.equal(postcodeKind('SW1A'), 'outcode');
  assert.equal(postcodeKind('BA1 1'), 'partial');
  assert.equal(postcodeKind('Wells'), null);
  assert.equal(postcodeKind('Bath'), null);
  assert.equal(tidyPostcode('ba11lz'), 'BA1 1LZ');
});

test('full postcode search uses Postcodes.io', async () => {
  mockFetch({
    'postcodes.io/postcodes/BA1%201LZ': {
      result: { postcode: 'BA1 1LZ', latitude: 51.38, longitude: -2.36, parish: null, admin_ward: 'Kingsmead', admin_district: 'Bath and North East Somerset', country: 'England' },
    },
  });
  const r = await searchPlaces('ba1 1lz');
  assert.equal(r.length, 1);
  assert.equal(r[0].name, 'BA1 1LZ, Kingsmead');
  assert.equal(r[0].detail, 'Bath and North East Somerset, England');
});

test('place names: UK villages first, then the world, no duplicates', async () => {
  mockFetch({
    'postcodes.io/places': {
      result: [
        { name_1: 'Wells Road', local_type: 'Named Road', district_borough: null, county_unitary: 'Bristol', region: 'South West', country: 'England', latitude: 51.4, longitude: -2.5 },
        { name_1: 'Wellsborough', local_type: 'Hamlet', district_borough: 'Hinckley and Bosworth', county_unitary: 'Leicestershire', region: 'East Midlands', country: 'England', latitude: 52.6, longitude: -1.5 },
        { name_1: 'Wells', local_type: 'City', district_borough: 'Mendip', county_unitary: 'Somerset', region: 'South West', country: 'England', latitude: 51.209, longitude: -2.647 },
      ],
    },
    'geocoding-api.open-meteo.com': {
      results: [
        { name: 'Wells', latitude: 51.2096, longitude: -2.6471, country: 'United Kingdom', admin1: 'England', admin2: 'Somerset' },
        { name: 'Wells', latitude: 44.11, longitude: -70.6, country: 'United States', admin1: 'Maine' },
      ],
    },
  });
  const r = await searchPlaces('Wells');
  assert.deepEqual(
    r.map((p) => `${p.name} | ${p.detail}`),
    ['Wells | City, Mendip, England', 'Wellsborough | Hamlet, Hinckley and Bosworth, England', 'Wells | Maine, United States'],
  );
});

test('search still works when one source is down', async () => {
  mockFetch({ 'postcodes.io/places': new Error('offline'), 'open-meteo.com': { results: [{ name: 'Paris', latitude: 48.85, longitude: 2.35, country: 'France' }] } });
  const r = await searchPlaces('Paris');
  assert.equal(r[0].name, 'Paris');
});

test('units', () => {
  assert.equal(formatTemp(10, '°F'), '50°');
  assert.equal(formatTemp(-0.3, '°C'), '0°');
  assert.equal(formatWind(10, 'km/h'), '16 km/h');
  assert.equal(formatWind(10, 'm/s'), '4 m/s');
  const h = { time: 0, cloudLow: 0, cloudMid: 0, cloudHigh: 0, cloudTotal: 0, precipProbability: 0, precipitation: 0, windSpeed: 8, windGust: 15, visibility: 30000, temperature: 3, apparentTemperature: -1 };
  assert.equal(windLine(h, { temp: '°C', wind: 'km/h' }), 'Light breeze, gusting to 24 km/h');
  assert.equal(temperatureLine(h, { temp: '°F', wind: 'mph' }), '37°, but feels like 30°');
});

test('reorder', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b'], 1, 5), ['a', 'b']);
});


const pl = (id: string, favourite?: boolean): SavedLocation => ({ id, name: id, latitude: 0, longitude: 0, createdAt: 0, favourite });

test('favourites: up to three, kept at the top in their own order', () => {
  let list = [pl('a'), pl('b'), pl('c'), pl('d'), pl('e')];
  list = toggleFavourite(list, 'c').list;
  list = toggleFavourite(list, 'e').list;
  assert.deepEqual(list.map((p) => p.id), ['c', 'e', 'a', 'b', 'd']);
  list = toggleFavourite(list, 'a').list;
  const r = toggleFavourite(list, 'b');
  assert.equal(r.full, true);
  assert.equal(r.list, list);
  list = toggleFavourite(list, 'e').list;
  assert.deepEqual(list.map((p) => p.id), ['c', 'a', 'e', 'b', 'd']);
  assert.deepEqual(favouritesFirst([pl('x'), pl('y', true), pl('z')]).map((p) => p.id), ['y', 'x', 'z']);
});


test('sun path shapes: drawn round the place, circle 39% of the map wide', () => {
  const day = sunDay('2026-06-21', 'Europe/London', 51.5, -0.12);
  const fc = sunPathShapes(day, day.apex.time, { latitude: 51.5, longitude: -0.12 }, 15, 400);
  const place = fc.features.find((f) => f.properties?.k === 'place')!.geometry as GeoJSON.Point;
  assert.ok(Math.abs(place.coordinates[0] + 0.12) < 1e-9 && Math.abs(place.coordinates[1] - 51.5) < 1e-9);
  const ring = fc.features.find((f) => f.properties?.k === 'ring')!.geometry as GeoJSON.LineString;
  // North point of the ring: 156 px above the place at zoom 15 (512 px world tiles).
  const north = ring.coordinates[0];
  const metresPerPx = (40075016.7 * Math.cos((51.5 * Math.PI) / 180)) / (512 * 2 ** 15);
  const metres = ((north[1] - 51.5) * Math.PI * 6378137) / 180;
  assert.ok(Math.abs(metres / metresPerPx - 156) < 2, String(metres / metresPerPx));
  assert.ok(fc.features.some((f) => f.properties?.k === 'sun'));
  assert.ok(fc.features.some((f) => f.properties?.k === 'golden'));
});
