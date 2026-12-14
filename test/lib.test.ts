/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildOpenMeteoUrl, parseOpenMeteo } from '../src/lib/providers/open-meteo';
import { buildDays } from '../src/lib/days';
import { cloudLine, hourSummary, rainLine, temperatureLine, visibilityLine, windLine, brightnessSunLine } from '../src/lib/describe';
import { clearSkyHour } from '../src/lib/light';
import { bestSpell, dayWindBand, droneVerdict, moonBand, temperatureBand, scoreHour, spanBand, word, type HourScore } from '../src/lib/score';
import { moonAt, moonLine, phaseName } from '../src/lib/moon';
import { dayLight, sunPosition } from '../src/lib/sun';
import { dayKey, formatClock, formatTime } from '../src/lib/time';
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

test('times are shown in the location time zone', () => {
  assert.equal(formatTime(MIDSUMMER_NOON, 'Europe/London'), '13:00');
  assert.equal(formatTime(MIDSUMMER_NOON, 'America/New_York'), '08:00');
  assert.equal(dayKey(Date.UTC(2026, 5, 21, 23, 30), 'Europe/London'), '2026-06-22');
  assert.equal(formatClock(Date.UTC(2026, 5, 21, 10, 30), 'Europe/London'), '11.30am');
  assert.equal(formatClock(Date.UTC(2026, 5, 21, 11), 'Europe/London'), 'noon');
  assert.equal(formatClock(Date.UTC(2026, 5, 21, 14), 'Europe/London'), '3pm');
});

test('parser moves preceding-hour radiation onto the hour it describes', () => {
  const f = parseOpenMeteo({
    latitude: 51.5,
    longitude: -0.12,
    timezone: 'Europe/London',
    hourly: {
      time: [1, 2, 3],
      cloud_cover_low_icon_seamless: [0, 0, 0],
      cloud_cover_mid_icon_seamless: [0, 0, 0],
      cloud_cover_high_icon_seamless: [0, 0, 0],
      shortwave_radiation_icon_seamless: [0, 100, 200],
      direct_radiation_icon_seamless: [0, 50, 150],
    },
  });
  assert.equal(f.hours[0].shortwave, 100);
  assert.equal(f.hours[1].direct, 150);
  assert.equal(f.hours[2].shortwave, null);
});

/** An hour with radiation set to a share of a clear sky, as a model would forecast it. */
function lit(time: number, brightness: number, sunshine: number, over: Partial<HourlyPoint> = {}): HourlyPoint {
  const c = clearSkyHour(time, LONDON.lat, LONDON.lon);
  return hour(time, { shortwave: c.global * brightness, direct: c.direct * 0.85 * sunshine, ...over });
}
const score = (p: HourlyPoint) => scoreHour(p, LONDON.lat, LONDON.lon);

test('clear, steady sun is green for day photography with a sun icon', () => {
  const s = score(lit(MIDSUMMER_NOON, 1, 1));
  assert.equal(s.mode, 'day');
  assert.equal(s.band, 'green');
  assert.equal(s.main, 'sun');
  assert.equal(word(s.band), 'Good');
});

test('bright overcast is amber (the next best, Neil), gloomy is red', () => {
  const bright = score(lit(MIDSUMMER_NOON, 0.75, 0, { cloudLow: 100, cloudTotal: 100 }));
  assert.equal(bright.band, 'amber');
  assert.equal(bright.main, 'bright');
  const gloomy = score(lit(MIDSUMMER_NOON, 0.2, 0, { cloudLow: 100, cloudTotal: 100 }));
  assert.equal(gloomy.band, 'red');
  assert.equal(gloomy.main, 'dull');
});

test('sunny spells and high cloud are amber; thin high cloud with sun stays green', () => {
  assert.equal(score(lit(MIDSUMMER_NOON, 0.8, 0.45, { cloudLow: 50, cloudTotal: 50 })).band, 'amber');
  assert.equal(score(lit(MIDSUMMER_NOON, 0.95, 0.9, { cloudHigh: 30, cloudTotal: 30 })).band, 'green');
  assert.equal(score(lit(MIDSUMMER_NOON, 0.9, 0.8, { cloudHigh: 90, cloudTotal: 90 })).band, 'amber');
});

test('rain: light rain amber, moderate or heavy rain red, and rain shows as the hour icon', () => {
  const light = score(lit(MIDSUMMER_NOON, 1, 1, { precipitation: 0.3, precipProbability: 40 }));
  assert.equal(light.band, 'amber');
  const wet = score(lit(MIDSUMMER_NOON, 0.4, 0, { precipitation: 2, precipProbability: 90, cloudLow: 100, cloudTotal: 100 }));
  assert.equal(wet.band, 'red');
  assert.equal(wet.main, 'rain');
});

test('mist and fog: haze amber, heavy mist or fog red', () => {
  assert.equal(score(lit(MIDSUMMER_NOON, 1, 1, { visibility: 3000 })).factors.mist, 'amber');
  const fog = score(lit(MIDSUMMER_NOON, 1, 1, { visibility: 600, humidity: 98 }));
  assert.equal(fog.band, 'red');
  assert.equal(fog.main, 'mist');
  assert.equal(hourSummary(fog), 'Fog');
});

test('night: every cloud layer, wind, mist and rain count; the moon does not', () => {
  const midnight = Date.UTC(2026, 11, 9, 0);
  const clear = score(hour(midnight, { windSpeed: 3, windGust: 6 }));
  assert.equal(clear.mode, 'night');
  assert.equal(clear.band, 'green');
  assert.equal(hourSummary(clear), 'Clear and calm');
  assert.equal(clear.factors.sun, undefined);
  assert.equal(score(hour(midnight, { windSpeed: 3, cloudHigh: 40, cloudTotal: 40 })).band, 'amber');
  assert.equal(score(hour(midnight, { windSpeed: 3, cloudHigh: 90, cloudTotal: 90 })).band, 'red');
  assert.equal(score(hour(midnight, { windSpeed: 12, windGust: 18 })).band, 'amber');
  const windy = score(hour(midnight, { windSpeed: 22, windGust: 35 }));
  assert.equal(windy.band, 'red');
  assert.equal(windy.main, 'wind');
});

test('day lasts through golden hour; blue hour belongs to the night', () => {
  // 9 Dec 2026, London: sunset about 15:52, blue hour about 16:20–16:40.
  assert.equal(score(hour(Date.UTC(2026, 11, 9, 15))).mode, 'day');
  assert.equal(score(hour(Date.UTC(2026, 11, 9, 17))).mode, 'night');
});

test('without radiation data the light falls back to cloud layers', () => {
  const clear = score(hour(MIDSUMMER_NOON));
  assert.equal(clear.band, 'green');
  assert.equal(clear.light.measured, false);
});

const fake = (band: HourScore['band'], i: number) => ({ band, time: i * 3600_000 }) as HourScore;

test('one good hour cannot make a day green: 3 green daylight hours needed, 2 at night', () => {
  const oneGreen = ['amber', 'green', 'amber', 'amber', 'red'] as const;
  assert.equal(spanBand(oneGreen.map(fake), 3), 'amber');
  assert.equal(spanBand(['green', 'green', 'green', 'red'].map((b, i) => fake(b as HourScore['band'], i)), 3), 'green');
  assert.equal(spanBand(['red', 'red', 'amber', 'red'].map((b, i) => fake(b as HourScore['band'], i)), 3), 'red');
  assert.equal(spanBand(['green', 'green'].map((b, i) => fake(b as HourScore['band'], i)), 2), 'green');
  // Late in the day, fewer hours than needed: all that remain must qualify.
  assert.equal(spanBand([fake('green', 0)], 3), 'green');
  assert.equal(spanBand([], 3), null);
});

test('best spell is the longest green run, else amber', () => {
  const b = bestSpell(['green', 'amber', 'green', 'green', 'amber'].map((x, i) => fake(x as HourScore['band'], i)));
  assert.deepEqual(b, { start: 2 * 3600_000, end: 4 * 3600_000, band: 'green', hours: 2 });
  assert.equal(bestSpell(['red', 'amber', 'red'].map((x, i) => fake(x as HourScore['band'], i)))!.band, 'amber');
});

test('moon phase, how much is lit, and its next rise or set', () => {
  assert.equal(phaseName(0), 'New moon');
  assert.equal(phaseName(0.5), 'Full moon');
  assert.equal(phaseName(0.8), 'Last quarter');
  const m = moonAt(Date.UTC(2026, 11, 9, 22), LONDON.lat, LONDON.lon);
  assert.ok(m.lit >= 0 && m.lit <= 1);
  assert.match(moonLine(m, 'Europe/London'), /^[A-Z][a-z ]+, \d+% lit, (rises|up until) \d\d:\d\d$/);
});

test('drone light follows Neil’s gust limits and flags rain first', () => {
  assert.deepEqual(droneVerdict(hour(0, { windGust: 12 })), { level: 'green', reason: null });
  assert.deepEqual(droneVerdict(hour(0, { windGust: 15 })), { level: 'orange', reason: 'Gusts' });
  assert.deepEqual(droneVerdict(hour(0, { windGust: 21 })), { level: 'red', reason: 'Gusts' });
  assert.deepEqual(droneVerdict(hour(0, { precipProbability: 80 })), { level: 'red', reason: 'Rain' });
  assert.deepEqual(droneVerdict(hour(0, { precipProbability: 30 })), { level: 'orange', reason: 'Rain' });
  assert.deepEqual(droneVerdict(hour(0, { visibility: 800 })), { level: 'red', reason: 'Poor visibility' });
  assert.deepEqual(droneVerdict(hour(0, { temperature: -3 })), { level: 'orange', reason: 'Cold batteries' });
});

test('detail lines read as agreed', () => {
  assert.equal(windLine(hour(0, { windSpeed: 8, windGust: 15 })), 'Light breeze, gusting to 15 mph');
  assert.equal(windLine(hour(0, { windSpeed: 2, windGust: 4 })), 'Calm');
  assert.equal(cloudLine(hour(0, { cloudHigh: 40, cloudTotal: 40 })), 'Thin, high cloud with 40% cover');
  assert.equal(cloudLine(hour(0)), 'Clear sky');
  assert.equal(
    cloudLine(hour(0, { cloudLow: 90, cloudTotal: 90, temperature: 8, dewPoint: 6 })),
    'Low cloud (base about 250 m) with 90% cover',
  );
  assert.equal(temperatureLine(hour(0, { temperature: 3, apparentTemperature: -1 })), '3°, but feels like -1°');
  assert.equal(temperatureLine(hour(0, { temperature: 12, apparentTemperature: 11.6 })), '12°');
  assert.equal(visibilityLine(hour(0, { visibility: 15000 })), 'Good, clear views into the distance');
  assert.equal(visibilityLine(hour(0, { visibility: 2000, humidity: 95 })), 'Poor, misty (2 km)');
  const s = score(lit(Date.UTC(2026, 11, 9, 10), 1, 1));
  assert.match(brightnessSunLine(s), /^Sunny, low in the south(-east)?, 1\d° high$/);
});

test('no position for a sun that cannot be seen, and short hour summaries', () => {
  const grey = score(lit(MIDSUMMER_NOON, 0.2, 0, { cloudLow: 100, cloudTotal: 100 }));
  assert.equal(brightnessSunLine(grey), 'Gloomy, no visible sunshine');
  assert.equal(hourSummary(grey), 'Gloomy');
  assert.equal(hourSummary(score(lit(MIDSUMMER_NOON, 1, 1))), 'Sunny');
  assert.equal(hourSummary(score(lit(MIDSUMMER_NOON, 0.4, 0, { precipitation: 0.5, precipProbability: 80 }))), 'Light rain');
  assert.equal(hourSummary(score(hour(Date.UTC(2026, 11, 9, 0)))), 'Clear and calm');
  assert.equal(hourSummary(score(hour(Date.UTC(2026, 11, 9, 0), { windSpeed: 12 }))), 'Clear night');
});

test('rain line gives chance, strength, start time and length', () => {
  const t0 = Date.UTC(2026, 5, 21, 9); // 10am BST
  const end = Date.UTC(2026, 5, 21, 23);
  const hours = [
    hour(t0),
    hour(t0 + 3600_000, { precipitation: 0.4, precipProbability: 70 }),
    hour(t0 + 7200_000),
  ];
  assert.equal(rainLine(hours.slice(1), 'Europe/London', end), '70% chance of light rain at 11am for an hour');
  assert.equal(rainLine(hours, 'Europe/London', end), 'Dry until 11am, then 70% chance of light rain for an hour');
  assert.equal(rainLine(hours.slice(2), 'Europe/London', end), 'Dry for the rest of the day');
});

test('15 days build with a day light, a night light and a 24-hour bar', () => {
  const start = Date.UTC(2026, 11, 9, 0);
  const hours: HourlyPoint[] = [];
  // Overcast and dull all day except one clear hour at noon; clear nights.
  for (let i = 0; i < 15 * 24; i++) {
    const h = i % 24;
    const night = h < 7 || h > 17;
    hours.push(hour(start + i * 3600_000, night || h === 12 ? { windSpeed: 3 } : { cloudLow: 100, cloudTotal: 100, precipitation: 1.5, precipProbability: 90 }));
  }
  const days = buildDays({ providerId: 'x', latitude: LONDON.lat, longitude: LONDON.lon, timezone: 'Europe/London', fetchedAt: 0, hours }, start);
  assert.equal(days.length, 15);
  // Neil's bug: one green hour no longer makes the whole day green.
  assert.equal(days[3].dayBand, 'red');
  assert.equal(days[3].nightBand, 'green');
  assert.equal(days[3].bar.length, 24);
  assert.equal(days[3].bar[12], 'green');
  assert.equal(days[3].bar[10], 'red');
  assert.equal(days[3].bestDay!.hours, 1);
  assert.ok(days[3].hours.every((h) => h.time >= days[3].start && h.time < days[3].end));
  // Every hour of the day is shown, night included.
  assert.equal(days[3].hours.length, 24);
  const midnight = days[3].hours[0];
  assert.equal(midnight.main, 'night');
  assert.equal(brightnessSunLine(midnight), 'Dark: night');
});

test('guidance lights for day wind, temperature and the moon leave the hour light alone', () => {
  const noon = Date.UTC(2026, 11, 9, 12);
  assert.equal(dayWindBand(hour(noon, { windSpeed: 10, windGust: 20 })), 'green');
  assert.equal(dayWindBand(hour(noon, { windSpeed: 16, windGust: 22 })), 'amber');
  assert.equal(dayWindBand(hour(noon, { windSpeed: 12, windGust: 42 })), 'red');
  assert.equal(temperatureBand(hour(noon, { temperature: 12, apparentTemperature: 10 })), 'green');
  assert.equal(temperatureBand(hour(noon, { temperature: 4, apparentTemperature: 1 })), 'amber');
  assert.equal(temperatureBand(hour(noon, { temperature: 26, apparentTemperature: 26 })), 'amber');
  assert.equal(temperatureBand(hour(noon, { temperature: -2, apparentTemperature: -6 })), 'red');
  assert.equal(moonBand({ lit: 0.95, altitude: -0.2 }), 'green');
  assert.equal(moonBand({ lit: 0.1, altitude: 0.5 }), 'green');
  assert.equal(moonBand({ lit: 0.5, altitude: 0.5 }), 'amber');
  assert.equal(moonBand({ lit: 0.9, altitude: 0.5 }), 'red');
  const windyNoon = score(hour(noon, { windSpeed: 30, windGust: 45 }));
  assert.equal(windyNoon.factors.wind, undefined);
});
