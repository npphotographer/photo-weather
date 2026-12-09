import { Camera, Map } from '@maplibre/maplibre-react-native';

import { mapStyleUrl, type PickMapProps } from './styles';

/** Phone map (MapLibre Native). Pinch to zoom, drag to pan; the pin stays in the centre. */
export function PickMap({ dark, initial, onCenter }: PickMapProps) {
  return (
    <Map
      style={{ flex: 1 }}
      mapStyle={mapStyleUrl(dark)}
      attribution
      attributionPosition={{ bottom: 8, left: 8 }}
      logo={false}
      touchPitch={false}
      onRegionDidChange={(e) => {
        const [lng, lat] = e.nativeEvent.center;
        onCenter(lat, lng);
      }}>
      <Camera initialViewState={{ center: [initial.longitude, initial.latitude], zoom: initial.zoom }} />
    </Map>
  );
}
