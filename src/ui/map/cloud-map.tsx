import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type MapRef, type ViewState } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';

import { UK_BOUNDS } from '@/lib/cloud-grid';

import { CLOUD_MAX_ZOOM, CLOUD_MIN_ZOOM, mapStyleUrl, PLACE_DOT, type CloudMapProps } from './styles';

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** Phone map for the Cloud map (MapLibre Native): drag to pan, pinch to zoom, no rotating. */
export function CloudMap({ dark, initial, place, shapes, paint, command, onView }: CloudMapProps) {
  const camera = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);
  const view = useRef({ center: [initial.longitude, initial.latitude] as [number, number], zoom: initial.zoom });

  const report = ({ center, zoom, bounds }: ViewState) => {
    view.current = { center: [center[0], center[1]], zoom };
    onView([bounds[0], bounds[1], bounds[2], bounds[3]]);
  };

  useEffect(() => {
    const c = camera.current;
    if (!c || !command) return;
    if (command.kind === 'uk') c.fitBounds(UK_BOUNDS, { padding: { top: 10, right: 10, bottom: 10, left: 10 }, duration: 400 });
    else {
      const zoom = Math.min(CLOUD_MAX_ZOOM, Math.max(CLOUD_MIN_ZOOM, view.current.zoom + (command.kind === 'in' ? 1 : -1)));
      c.easeTo({ center: view.current.center, zoom, duration: 250 });
    }
  }, [command]);

  return (
    <Map
      style={{ flex: 1 }}
      mapStyle={mapStyleUrl(dark)}
      attribution
      attributionPosition={{ bottom: 6, left: 6 }}
      logo={false}
      touchRotate={false}
      touchPitch={false}
      ref={mapRef}
      onDidFinishLoadingMap={() => mapRef.current?.getViewState().then(report).catch(() => {})}
      onRegionDidChange={(e) => report(e.nativeEvent)}>
      <Camera
        ref={camera}
        initialViewState={{ center: [initial.longitude, initial.latitude], zoom: initial.zoom }}
        minZoom={CLOUD_MIN_ZOOM}
        maxZoom={CLOUD_MAX_ZOOM}
      />
      <GeoJSONSource id="cloud" data={shapes ?? EMPTY}>
        {paint.map((p) => (
          <Layer
            key={p.id}
            id={`cloud-${p.id}`}
            type="fill"
            layout={{ visibility: p.opacity ? 'visible' : 'none' }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            paint={{ 'fill-color': p.colour, 'fill-opacity': (p.opacity ?? 0) as any, 'fill-antialias': false }}
          />
        ))}
      </GeoJSONSource>
      <GeoJSONSource id="place" data={{ type: 'Point', coordinates: place }}>
        <Layer id="place" type="circle" paint={PLACE_DOT} />
      </GeoJSONSource>
    </Map>
  );
}
