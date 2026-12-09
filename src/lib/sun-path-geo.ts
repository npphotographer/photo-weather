import { arcPieces, HORIZON, onCircle, type PathPoint, type SunDay } from './sun-path';
import { sunPosition } from './sun';

/**
 * The Sun tracker drawing (the day's arc, sunrise and sunset lines, the sun now) as map shapes,
 * for the phone map. Drawn by the map itself, the drawing moves with the streets under a finger
 * with no lag (Neil, 2026-12-09: dragging was "glitchy" while it was redrawn on top each frame).
 *
 * It is laid out in screen pixels round the place (the circle is 39% of the map's width, as on
 * the web) and turned into longitude and latitude for the given zoom. MapLibre's world is 512 px
 * wide at zoom 0, in Web Mercator.
 */
export function sunPathShapes(
  day: SunDay,
  time: number,
  place: { latitude: number; longitude: number },
  zoom: number,
  size: number,
): GeoJSON.FeatureCollection {
  const world = 512 * 2 ** zoom;
  const s = Math.sin((Math.max(-85.05, Math.min(85.05, place.latitude)) * Math.PI) / 180);
  const px = ((place.longitude + 180) / 360) * world;
  const py = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world;
  const ll = (q: { x: number; y: number }): [number, number] => {
    const x = px + q.x;
    const y = py + q.y;
    const lon = (x / world) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * y) / world;
    const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
    return [lon, lat];
  };
  const r = size * 0.39;
  const at = (bearing: number, radius: number) => ll(onCircle(bearing, radius, 0, 0));
  const line = (coords: [number, number][], k: string): GeoJSON.Feature => ({
    type: 'Feature',
    properties: { k },
    geometry: { type: 'LineString', coordinates: coords },
  });
  const point = (coord: [number, number], k: string, label?: string): GeoJSON.Feature => ({
    type: 'Feature',
    properties: label ? { k, label } : { k },
    geometry: { type: 'Point', coordinates: coord },
  });
  const arc = (run: PathPoint[], k: string) => line(run.map((p) => at(p.azimuth, r)), k);

  const centre = ll({ x: 0, y: 0 });
  const features: GeoJSON.Feature[] = [];
  const ring: [number, number][] = [];
  for (let b = 0; b <= 360; b += 5) ring.push(at(b, r));
  features.push(line(ring, 'ring'));
  features.push(point(ll({ x: 0, y: -r - 6 }), 'north', 'N'));
  if (day.riseBearing !== null) features.push(line([centre, at(day.riseBearing, r + 12)], 'rise'));
  if (day.setBearing !== null) features.push(line([centre, at(day.setBearing, r + 12)], 'set'));
  const pieces = arcPieces(day.points);
  for (const run of pieces.blue) if (run.length > 1) features.push(arc(run, 'blue'));
  for (const run of pieces.up) if (run.length > 1) features.push(arc(run, 'up'));
  for (const run of pieces.golden) if (run.length > 1) features.push(arc(run, 'golden'));
  const sun = sunPosition(time, place.latitude, place.longitude);
  if (sun.altitude > HORIZON) {
    const now = at(sun.azimuth, r);
    features.push(line([centre, now], 'hand'));
    features.push(point(now, 'sun'));
  }
  if (day.apex.altitude > HORIZON) features.push(point(at(day.apex.azimuth, r + 27), 'apex', `${Math.round(day.apex.altitude)}°`));
  features.push(point(centre, 'place'));
  return { type: 'FeatureCollection', features };
}
