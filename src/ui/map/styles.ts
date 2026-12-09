/**
 * OpenFreeMap vector map styles (agreed with Neil 2026-12-08): "Bright" in day mode, "Fiord" in
 * night mode, following the app theme. OpenFreeMap is free with no key or usage limits; map data
 * © OpenStreetMap contributors (ODbL), tiles schema © OpenMapTiles. The map shows these credits
 * itself, and they are listed on the Data sources and credits screen.
 */
export const mapStyleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? 'fiord' : 'bright'}`;

export interface MapView {
  latitude: number;
  longitude: number;
  zoom: number;
}

export interface PickMapProps {
  dark: boolean;
  initial: MapView;
  /** Called when the map stops moving, with the point under the centre pin. */
  onCenter: (latitude: number, longitude: number) => void;
}

/** Where the map is looking. */
export interface MapCamera {
  latitude: number;
  longitude: number;
  zoom: number;
}

/** Buttons outside the map steer it through this. */
export interface SunMapControl {
  zoomBy: (delta: number) => void;
  recentre: () => void;
}

export interface SunMapProps {
  dark: boolean;
  /** The place: the map opens centred on it and re-centres on it. */
  latitude: number;
  longitude: number;
  zoom: number;
  /** Called as the map moves (drag, pinch, buttons), so the sun's path can follow the place. */
  onMove: (camera: MapCamera) => void;
  control: { current: SunMapControl | null };
  /**
   * Phone only: the sun's path, drawn by the map itself so it moves with the streets (the
   * browser draws it on top instead).
   */
  path?: SunMapPath;
}

export interface SunMapPath {
  day: import('@/lib/sun-path').SunDay;
  time: number;
  /** Map width in px: the circle is 39% of it. */
  size: number;
  ink: string;
  halo: string;
  colours: { arc: string; golden: string; blue: string; sunrise: string; sunset: string; here: string };
}

/**
 * Screen offset (px) of a point from the map's centre, for a north-up map. MapLibre's world is
 * 512 px wide at zoom 0 (web and phone), in Web Mercator.
 */
export function offsetFromCentre(point: { latitude: number; longitude: number }, cam: MapCamera) {
  const world = 512 * 2 ** cam.zoom;
  const mx = (lon: number) => ((lon + 180) / 360) * world;
  const my = (lat: number) => {
    const s = Math.sin((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world;
  };
  let dx = mx(point.longitude) - mx(cam.longitude);
  // Take the short way round the date line.
  if (dx > world / 2) dx -= world;
  if (dx < -world / 2) dx += world;
  return { dx, dy: my(point.latitude) - my(cam.latitude) };
}

export type CloudMapCommand = { kind: 'in' | 'out' | 'uk'; n: number };

export interface CloudMapProps {
  dark: boolean;
  initial: MapView;
  /** The place, marked with a dot: [longitude, latitude]. */
  place: [number, number];
  /** Cloud shapes from useCloudGrid (properties l0..l23, m0..m23, h0..h23). */
  shapes: GeoJSON.FeatureCollection | null;
  /** Fill opacity expression for each layer, or null when that layer is switched off. */
  paint: { id: 'low' | 'mid' | 'high'; colour: string; opacity: unknown | null }[];
  /** The zoom buttons and UK button; `n` changes on every press. */
  command: CloudMapCommand | null;
  /** Called when the map stops moving, with what's in view: [west, south, east, north]. */
  onView: (bounds: [number, number, number, number]) => void;
}

/** Furthest out and in the Cloud map goes: whole UK, down to a town. */
export const CLOUD_MIN_ZOOM = 3.5;
export const CLOUD_MAX_ZOOM = 12;

/** The place's dot on the Cloud map (blue with a white ring, as in the mock-up). */
export const PLACE_DOT = {
  'circle-radius': 7,
  'circle-color': '#1f6fd1',
  'circle-stroke-color': '#ffffff',
  'circle-stroke-width': 3,
} as const;
