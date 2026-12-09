import { OPEN_METEO_MODELS } from './providers/open-meteo';

/**
 * Cloud map data (build stage 4, agreed with Neil 2026-12-08).
 *
 * For the part of the map in view we ask Open-Meteo for low, mid and high cloud at a grid of
 * about 15 by 15 points, for every hour of the chosen day, in one batch of multi-point requests.
 * Same licence rules as the Forecast: ICON and ECMWF models only (CC BY 4.0), credited on the map.
 *
 * Grid points sit on fixed "nice" steps of latitude and longitude, so panning the map reuses
 * points already fetched (each point is cached on its own), and only new points are requested.
 */

export type CloudLayer = 'low' | 'mid' | 'high';
export const CLOUD_LAYERS: CloudLayer[] = ['low', 'mid', 'high'];

/** [west, south, east, north] in degrees. */
export type Bounds = [number, number, number, number];

/** Whole UK (and a little sea round it), for the UK button. */
export const UK_BOUNDS: Bounds = [-8.7, 49.8, 1.9, 60.9];

export const HOURS_IN_DAY = 24;
/** At most this many grid steps across the view each way, so at most 15 x 15 points. */
export const MAX_STEPS = 14;
/** Grid steps in degrees. The smallest is about the size of the ICON-EU model's own grid. */
export const GRID_STEPS = [0.05, 0.1, 0.2, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5];
/** Points per request, which keeps each web address a sensible length. */
export const BATCH = 100;

export interface GridSpec {
  latStep: number;
  lonStep: number;
  lats: number[];
  lons: number[];
}

/** One point's cloud for the day: 24 values per layer (index = hour of the day), % cover or null. */
export interface PointCloud {
  low: (number | null)[];
  mid: (number | null)[];
  high: (number | null)[];
}

const round = (x: number) => Math.round(x * 10000) / 10000;

function stepFor(span: number): number {
  return GRID_STEPS.find((s) => span / s <= MAX_STEPS) ?? GRID_STEPS[GRID_STEPS.length - 1];
}

/** The grid of points that covers `bounds` (with one extra step round the edge). */
export function gridFor(bounds: Bounds): GridSpec {
  const [w, s, e, n] = bounds;
  const latStep = stepFor(Math.max(0.01, n - s));
  const lonStep = stepFor(Math.max(0.01, e - w));
  const lats: number[] = [];
  const lons: number[] = [];
  for (let i = Math.floor(s / latStep); i <= Math.ceil(n / latStep); i++) {
    const lat = round(i * latStep);
    if (lat >= -89 && lat <= 89) lats.push(lat);
  }
  for (let i = Math.floor(w / lonStep); i <= Math.ceil(e / lonStep); i++) lons.push(round(i * lonStep));
  return { latStep, lonStep, lats, lons };
}

export const pointKey = (day: string, lat: number, lon: number) => `${day}|${lat}|${lon}`;

export function buildCloudUrl(points: { lat: number; lon: number }[], day: string, timeZone: string): string {
  const params = new URLSearchParams({
    latitude: points.map((p) => p.lat).join(','),
    longitude: points.map((p) => p.lon).join(','),
    hourly: 'cloud_cover_low,cloud_cover_mid,cloud_cover_high',
    models: OPEN_METEO_MODELS.join(','),
    start_date: day,
    end_date: day,
    timeformat: 'unixtime',
    timezone: timeZone,
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

interface Reply {
  hourly?: Record<string, (number | null)[]> & { time: number[] };
}

function first(hourly: NonNullable<Reply['hourly']>, name: string, i: number): number | null {
  for (const model of OPEN_METEO_MODELS) {
    const v = hourly[`${name}_${model}`]?.[i];
    if (v !== null && v !== undefined) return v;
  }
  const v = hourly[name]?.[i];
  return v === null || v === undefined ? null : v;
}

/**
 * Reads a multi-point reply (a list, one entry per point, in the order asked; a single point
 * comes back as one object). `midnight` is the start of the day in the place's time zone.
 */
export function parseCloudReply(json: Reply | Reply[], midnight: number): PointCloud[] {
  const list = Array.isArray(json) ? json : [json];
  return list.map((r) => {
    const out: PointCloud = {
      low: Array(HOURS_IN_DAY).fill(null),
      mid: Array(HOURS_IN_DAY).fill(null),
      high: Array(HOURS_IN_DAY).fill(null),
    };
    const hourly = r.hourly;
    if (!hourly) return out;
    hourly.time.forEach((t, i) => {
      // Clock-change days have 23 or 25 hours: place each by its time since midnight.
      const h = Math.round((t * 1000 - midnight) / 3600_000);
      if (h < 0 || h >= HOURS_IN_DAY) return;
      out.low[h] = first(hourly, 'cloud_cover_low', i);
      out.mid[h] = first(hourly, 'cloud_cover_mid', i);
      out.high[h] = first(hourly, 'cloud_cover_high', i);
    });
    return out;
  });
}

/** Detail added between grid points, so the cloud shows as soft shapes rather than big squares. */
export const SMOOTH = 5;

/**
 * Turns the grid into map shapes: small cells filled in between the points by blending the four
 * nearest points. Each cell carries every hour for every layer (properties l0..l23, m0..m23,
 * h0..h23, % cover), so moving the time slider only changes which value the map draws.
 */
export function cloudShapes(grid: GridSpec, cloudAt: (lat: number, lon: number) => PointCloud | undefined): GeoJSON.FeatureCollection {
  const { lats, lons } = grid;
  const features: GeoJSON.Feature[] = [];
  if (lats.length < 2 || lons.length < 2) return { type: 'FeatureCollection', features };
  const pts = lats.map((lat) => lons.map((lon) => cloudAt(lat, lon)));
  const prefix: Record<CloudLayer, string> = { low: 'l', mid: 'm', high: 'h' };
  let id = 0;
  for (let j = 0; j < lats.length - 1; j++) {
    for (let i = 0; i < lons.length - 1; i++) {
      const a = pts[j][i];
      const b = pts[j][i + 1];
      const c = pts[j + 1][i];
      const d = pts[j + 1][i + 1];
      if (!a || !b || !c || !d) continue;
      for (let sj = 0; sj < SMOOTH; sj++) {
        for (let si = 0; si < SMOOTH; si++) {
          const fx = (si + 0.5) / SMOOTH;
          const fy = (sj + 0.5) / SMOOTH;
          const props: Record<string, number> = {};
          let any = false;
          for (const layer of CLOUD_LAYERS) {
            for (let h = 0; h < HOURS_IN_DAY; h++) {
              const v = blend(a[layer][h], b[layer][h], c[layer][h], d[layer][h], fx, fy);
              // Clear sky is left out (the map reads a missing value as 0), which keeps the data small.
              if (v > 0) {
                props[prefix[layer] + h] = v;
                any = true;
              }
            }
          }
          if (!any) continue;
          const lat0 = lats[j] + ((lats[j + 1] - lats[j]) * sj) / SMOOTH;
          const lat1 = lats[j] + ((lats[j + 1] - lats[j]) * (sj + 1)) / SMOOTH;
          const lon0 = lons[i] + ((lons[i + 1] - lons[i]) * si) / SMOOTH;
          const lon1 = lons[i] + ((lons[i + 1] - lons[i]) * (si + 1)) / SMOOTH;
          features.push({
            type: 'Feature',
            id: id++,
            properties: props,
            geometry: {
              type: 'Polygon',
              coordinates: [
                [
                  [round(lon0), round(lat0)],
                  [round(lon1), round(lat0)],
                  [round(lon1), round(lat1)],
                  [round(lon0), round(lat1)],
                  [round(lon0), round(lat0)],
                ],
              ],
            },
          });
        }
      }
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Bilinear blend of the four corners (a bottom-left, b bottom-right, c top-left, d top-right). */
function blend(a: number | null, b: number | null, c: number | null, d: number | null, fx: number, fy: number): number {
  const vals = [a, b, c, d];
  const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
  let sum = 0;
  let weight = 0;
  vals.forEach((v, k) => {
    if (v === null) return;
    sum += v * w[k];
    weight += w[k];
  });
  return weight ? Math.round(sum / weight) : 0;
}

/** The property a layer reads for an hour, e.g. "l10" for low cloud at 10:00. */
export const cloudProp = (layer: CloudLayer, hour: number) => `${{ low: 'l', mid: 'm', high: 'h' }[layer]}${hour}`;
