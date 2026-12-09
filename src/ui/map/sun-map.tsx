import { Camera, GeoJSONSource, Layer, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { sunPathShapes } from '@/lib/sun-path-geo';

import { mapStyleUrl, type SunMapProps } from './styles';

const MAP_STYLE = { flex: 1 } as const;
const FONT_BOLD = ['Noto Sans Bold'];

/**
 * Phone map for the Sun tracker (MapLibre Native). Drag and pinch to look around (Neil,
 * 2026-12-09); it stays north up so the sun's path keeps its bearings.
 *
 * Smooth dragging (Neil, 2026-12-09, "glitchy" on Android): the sun's path is drawn by the map
 * itself, so it moves with the streets under a finger instead of being redrawn on top of the map
 * a frame behind. The map is memoised and its own props never change, so moving the time slider
 * only updates the drawing. The path keeps its size on screen: it is laid out again for the new
 * zoom once a pinch ends.
 */
export const SunMap = memo(function SunMap({ dark, latitude, longitude, zoom, onMove, control, path }: SunMapProps) {
  const camera = useRef<CameraRef>(null);
  const zoomNow = useRef(zoom);
  const [drawZoom, setDrawZoom] = useState(zoom);

  useEffect(() => {
    control.current = {
      zoomBy: (d) => {
        zoomNow.current = Math.max(3, Math.min(19, zoomNow.current + d));
        camera.current?.zoomTo(zoomNow.current, { duration: 200 });
      },
      recentre: () => camera.current?.easeTo({ center: [longitude, latitude], duration: 300 }),
    };
    return () => {
      control.current = null;
    };
  }, [control, latitude, longitude]);

  const move = useRef(onMove);
  move.current = onMove;
  // Only when the map comes to rest: nothing is redrawn while a finger is moving it.
  const settled = useCallback((e: { nativeEvent: { center: [number, number] | number[]; zoom: number } }) => {
    const [lng, lat] = e.nativeEvent.center;
    zoomNow.current = e.nativeEvent.zoom;
    setDrawZoom(e.nativeEvent.zoom);
    move.current({ latitude: lat, longitude: lng, zoom: e.nativeEvent.zoom });
  }, []);
  const start = useRef({ center: [longitude, latitude] as [number, number], zoom }).current;

  const shapes = useMemo(
    () => (path && path.size > 0 ? sunPathShapes(path.day, path.time, { latitude, longitude }, drawZoom, path.size) : null),
    [path?.day, path?.time, path?.size, latitude, longitude, drawZoom],
  );
  const c = path?.colours;
  const is = (k: string) => ['==', ['get', 'k'], k] as const;

  return (
    <Map
      style={MAP_STYLE}
      mapStyle={mapStyleUrl(dark)}
      // The credit is a line of text under the map, so it can always be seen (Neil, 2026-12-09).
      attribution={false}
      logo={false}
      touchRotate={false}
      touchPitch={false}
      onRegionDidChange={settled}>
      <Camera ref={camera} initialViewState={start} />
      {shapes && c && path && (
        <GeoJSONSource id="sunpath" data={shapes}>
          <Layer id="sp-ring" type="line" filter={is('ring') as never} paint={{ 'line-color': path.ink, 'line-opacity': 0.25, 'line-width': 1, 'line-dasharray': [3, 5] }} />
          <Layer id="sp-rise" type="line" filter={is('rise') as never} paint={{ 'line-color': c.sunrise, 'line-width': 2.5, 'line-dasharray': [2.4, 1.6] }} />
          <Layer id="sp-set" type="line" filter={is('set') as never} paint={{ 'line-color': c.sunset, 'line-width': 2.5, 'line-dasharray': [2.4, 1.6] }} />
          <Layer id="sp-blue" type="line" filter={is('blue') as never} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': c.blue, 'line-width': 7 }} />
          <Layer id="sp-up" type="line" filter={is('up') as never} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': c.arc, 'line-width': 5 }} />
          <Layer id="sp-golden" type="line" filter={is('golden') as never} layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': c.golden, 'line-width': 7 }} />
          <Layer id="sp-hand" type="line" filter={is('hand') as never} paint={{ 'line-color': path.ink, 'line-width': 2.5 }} />
          <Layer id="sp-sun" type="circle" filter={is('sun') as never} paint={{ 'circle-radius': 10, 'circle-color': c.arc, 'circle-stroke-color': path.ink, 'circle-stroke-width': 2 }} />
          <Layer id="sp-place" type="circle" filter={is('place') as never} paint={{ 'circle-radius': 7, 'circle-color': c.here, 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 }} />
          <Layer
            id="sp-labels"
            type="symbol"
            filter={['any', is('north'), is('apex')] as never}
            layout={{
              'text-field': ['get', 'label'],
              'text-font': FONT_BOLD,
              'text-size': ['case', is('north'), 11, 13] as never,
              'text-anchor': ['case', is('north'), 'bottom', 'center'] as never,
              'text-allow-overlap': true,
              'text-ignore-placement': true,
            }}
            paint={{ 'text-color': path.ink, 'text-halo-color': path.halo, 'text-halo-width': 1.5 }}
          />
        </GeoJSONSource>
      )}
    </Map>
  );
});
