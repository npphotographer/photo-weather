import { Camera, Map, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';

import { mapStyleUrl, type SunMapProps } from './styles';

/**
 * Phone map for the Sun tracker (MapLibre Native). Drag and pinch to look around (Neil,
 * 2026-12-09); it stays north up so the sun's path, drawn over it, keeps its bearings.
 */
export function SunMap({ dark, latitude, longitude, zoom, onMove, control }: SunMapProps) {
  const camera = useRef<CameraRef>(null);
  const zoomNow = useRef(zoom);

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

  const report = (e: { nativeEvent: { center: [number, number] | number[]; zoom: number } }) => {
    const [lng, lat] = e.nativeEvent.center;
    zoomNow.current = e.nativeEvent.zoom;
    onMove({ latitude: lat, longitude: lng, zoom: e.nativeEvent.zoom });
  };

  return (
    <Map
      style={{ flex: 1 }}
      mapStyle={mapStyleUrl(dark)}
      // The credit is a line of text under the map, so it can always be seen (Neil, 2026-12-09).
      attribution={false}
      logo={false}
      touchRotate={false}
      touchPitch={false}
      onRegionIsChanging={report}
      onRegionDidChange={report}>
      <Camera ref={camera} initialViewState={{ center: [longitude, latitude], zoom }} />
    </Map>
  );
}
