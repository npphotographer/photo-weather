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

export interface SunMapProps {
  dark: boolean;
  latitude: number;
  longitude: number;
  zoom: number;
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
