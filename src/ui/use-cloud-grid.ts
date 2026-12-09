import { useEffect, useState } from 'react';

import { BATCH, buildCloudUrl, cloudShapes, gridFor, parseCloudReply, pointKey, type Bounds, type PointCloud } from '@/lib/cloud-grid';
import { zonedMidnight } from '@/lib/sun-path';

/** Points already fetched this session, shared by every Cloud map (a forecast changes slowly). */
const cache = new Map<string, { at: number; cloud: PointCloud }>();
const KEEP = 60 * 60_000;
const MAX_CACHED = 6000;

function cached(key: string): PointCloud | undefined {
  const hit = cache.get(key);
  return hit && Date.now() - hit.at < KEEP ? hit.cloud : undefined;
}

export interface CloudGridState {
  shapes: GeoJSON.FeatureCollection | null;
  loading: boolean;
  error: string | null;
  /** Asks again after an error. */
  retry: () => void;
}

/** Cloud shapes for the map's view on one day. Fetches only the grid points it hasn't got yet. */
export function useCloudGrid(bounds: Bounds | null, day: string, timeZone: string): CloudGridState {
  const [state, setState] = useState<Omit<CloudGridState, 'retry'>>({ shapes: null, loading: false, error: null });
  const [attempt, setAttempt] = useState(0);
  const boundsKey = bounds?.map((b) => b.toFixed(3)).join(',') ?? '';

  useEffect(() => {
    if (!bounds) return;
    const grid = gridFor(bounds);
    const midnight = zonedMidnight(day, timeZone);
    const build = () =>
      cloudShapes(grid, (lat, lon) => cached(pointKey(day, lat, lon)));
    const missing: { lat: number; lon: number }[] = [];
    for (const lat of grid.lats) for (const lon of grid.lons) if (!cached(pointKey(day, lat, lon))) missing.push({ lat, lon });

    if (!missing.length) {
      setState({ shapes: build(), loading: false, error: null });
      return;
    }
    const abort = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    (async () => {
      try {
        const batches: { lat: number; lon: number }[][] = [];
        for (let i = 0; i < missing.length; i += BATCH) batches.push(missing.slice(i, i + BATCH));
        await Promise.all(
          batches.map(async (pts) => {
            const res = await fetch(buildCloudUrl(pts, day, timeZone), { signal: abort.signal });
            if (!res.ok) throw new Error(res.status === 429 ? 'busy' : `status ${res.status}`);
            const clouds = parseCloudReply(await res.json(), midnight);
            pts.forEach((p, i) => clouds[i] && cache.set(pointKey(day, p.lat, p.lon), { at: Date.now(), cloud: clouds[i] }));
          }),
        );
        if (cache.size > MAX_CACHED) {
          // Oldest first (a Map keeps the order things were added).
          for (const k of [...cache.keys()].slice(0, cache.size - MAX_CACHED)) cache.delete(k);
        }
        if (!abort.signal.aborted) setState({ shapes: build(), loading: false, error: null });
      } catch (e) {
        if (abort.signal.aborted) return;
        const busy = e instanceof Error && e.message === 'busy';
        setState((s) => ({
          shapes: s.shapes,
          loading: false,
          error: busy ? 'The cloud data service is busy. Try again in a minute.' : "Couldn't load the cloud. Check your connection.",
        }));
      }
    })();
    return () => abort.abort();
    // boundsKey stands in for bounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundsKey, day, timeZone, attempt]);

  return { ...state, retry: () => setAttempt((a) => a + 1) };
}
