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
