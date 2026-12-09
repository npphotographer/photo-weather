/**
 * Place search, as you type.
 *
 * - UK postcodes (full or partial, e.g. "BA1 1LZ", "BA1 1", "BA1"): Postcodes.io.
 * - UK place names, down to villages and hamlets: Postcodes.io "places" (Ordnance Survey
 *   OS Open Names).
 * - Everywhere else: Open-Meteo geocoding (GeoNames data).
 *
 * Licences: Postcodes.io data is OS / Royal Mail / ONS under the Open Government Licence v3.0;
 * GeoNames is CC BY 4.0. Both are credited on the Data sources and credits screen.
 */
export interface Place {
  name: string;
  detail: string;
  latitude: number;
  longitude: number;
}

const POSTCODES = 'https://api.postcodes.io';

const FULL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
const PARTIAL_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?(\s*\d[A-Z]?)?$/i;
/** Outward code only, e.g. "BA1" or "SW1A" (needs a digit, so place names never match). */
const OUTCODE = /^[A-Z]{1,2}\d[A-Z\d]?$/i;

export function postcodeKind(q: string): 'full' | 'partial' | 'outcode' | null {
  const s = q.trim();
  if (FULL_POSTCODE.test(s)) return 'full';
  if (OUTCODE.test(s)) return 'outcode';
  if (PARTIAL_POSTCODE.test(s)) return 'partial';
  return null;
}

/** "ba11lz" → "BA1 1LZ" */
export function tidyPostcode(q: string): string {
  const s = q.replace(/\s+/g, '').toUpperCase();
  return s.length > 3 ? `${s.slice(0, -3)} ${s.slice(-3)}` : s;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const join = (parts: (string | null | undefined)[]) =>
  parts.filter((x, i, a): x is string => !!x && a.indexOf(x) === i).join(', ');

async function getJson<T>(url: string, signal?: AbortSignal, init?: RequestInit): Promise<T | null> {
  const res = await fetch(url, { ...init, signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  return (await res.json()) as T;
}

interface PostcodeResult {
  postcode: string;
  latitude: number | null;
  longitude: number | null;
  parish: string | null;
  admin_ward: string | null;
  admin_district: string | null;
  country: string | null;
}

function fromPostcode(r: PostcodeResult): Place | null {
  if (r.latitude == null || r.longitude == null) return null;
  const parish = r.parish && !/unparished/i.test(r.parish) ? r.parish : null;
  const area = parish ?? r.admin_ward ?? r.admin_district;
  return {
    name: area ? `${r.postcode}, ${area}` : r.postcode,
    detail: join([r.admin_district, r.country]),
    latitude: r.latitude,
    longitude: r.longitude,
  };
}

async function searchPostcodes(q: string, signal?: AbortSignal): Promise<Place[]> {
  const kind = postcodeKind(q);
  if (kind === 'full') {
    const j = await getJson<{ result: PostcodeResult }>(`${POSTCODES}/postcodes/${encodeURIComponent(tidyPostcode(q))}`, signal);
    const p = j?.result ? fromPostcode(j.result) : null;
    if (p) return [p];
  }
  const out: Place[] = [];
  if (kind === 'outcode') {
    const j = await getJson<{
      result: { outcode: string; latitude: number | null; longitude: number | null; admin_district: string[]; country: string[] };
    }>(`${POSTCODES}/outcodes/${encodeURIComponent(q.trim().toUpperCase())}`, signal);
    const r = j?.result;
    if (r && r.latitude != null && r.longitude != null) {
      out.push({
        name: `${r.outcode} (postcode area)`,
        detail: join([...(r.admin_district ?? []).slice(0, 2), r.country?.[0]]),
        latitude: r.latitude,
        longitude: r.longitude,
      });
    }
  }
  // Suggest whole postcodes that start with what has been typed.
  const auto = await getJson<{ result: string[] | null }>(
    `${POSTCODES}/postcodes/${encodeURIComponent(q.trim())}/autocomplete?limit=6`,
    signal,
  );
  const codes = auto?.result ?? [];
  if (codes.length) {
    const bulk = await getJson<{ result: { result: PostcodeResult | null }[] }>(`${POSTCODES}/postcodes`, signal, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postcodes: codes }),
    });
    for (const b of bulk?.result ?? []) {
      const p = b.result ? fromPostcode(b.result) : null;
      if (p) out.push(p);
    }
  }
  return out;
}

interface OsPlace {
  name_1: string;
  local_type: string | null;
  district_borough: string | null;
  county_unitary: string | null;
  region: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}

/** Most useful kinds of place first; roads and the like are left out. */
const PLACE_RANK: Record<string, number> = {
  City: 0,
  Town: 1,
  Village: 2,
  'Suburban Area': 3,
  Hamlet: 4,
  'Other Settlement': 5,
};

async function searchUkPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const j = await getJson<{ result: OsPlace[] | null }>(`${POSTCODES}/places?q=${encodeURIComponent(q.trim())}&limit=20`, signal);
  const lower = q.trim().toLowerCase();
  return (j?.result ?? [])
    .filter((r) => r.local_type == null || r.local_type in PLACE_RANK)
    .map((r, i) => ({ r, i, score: (r.name_1.toLowerCase().startsWith(lower) ? 0 : 10) + (PLACE_RANK[r.local_type ?? ''] ?? 6) }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map(({ r }) => ({
      name: r.name_1,
      detail: join([r.local_type && r.local_type !== 'Other Settlement' ? cap(r.local_type.toLowerCase()) : null, r.district_borough ?? r.county_unitary, r.country]),
      latitude: r.latitude,
      longitude: r.longitude,
    }));
}

interface GeoResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  admin2?: string;
}

async function searchWorld(q: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q.trim())}&count=10&language=en&format=json`;
  const json = await getJson<{ results?: GeoResult[] }>(url, signal);
  return (json?.results ?? []).map((r) => ({
    name: r.name,
    detail: join([r.admin2, r.admin1, r.country]),
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

/** Distance in km between two places (good enough for spotting duplicates). */
function km(a: Place, b: Place): number {
  const dLat = (a.latitude - b.latitude) * 111;
  const dLon = (a.longitude - b.longitude) * 111 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.hypot(dLat, dLon);
}

/** Combined search: postcodes, then UK places, then the rest of the world, without duplicates. */
export async function searchPlaces(query: string, signal?: AbortSignal, max = 8): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (postcodeKind(q)) {
    const pcs = await searchPostcodes(q, signal).catch((e) => {
      if (signal?.aborted) throw e;
      return [] as Place[];
    });
    if (pcs.length) return pcs.slice(0, max);
  }
  const settle = <T,>(p: Promise<T[]>) =>
    p.catch((e) => {
      if (signal?.aborted) throw e;
      return e as Error;
    });
  const [uk, world] = await Promise.all([settle(searchUkPlaces(q, signal)), settle(searchWorld(q, signal))]);
  if (uk instanceof Error && world instanceof Error) throw world;
  const out: Place[] = [];
  for (const p of [...(uk instanceof Error ? [] : uk.slice(0, 5)), ...(world instanceof Error ? [] : world)]) {
    if (out.some((o) => o.name.toLowerCase() === p.name.toLowerCase() && km(o, p) < 5)) continue;
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}
