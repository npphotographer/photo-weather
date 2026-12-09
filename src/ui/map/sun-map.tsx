import { Camera, Map } from '@maplibre/maplibre-react-native';

import { mapStyleUrl, type SunMapProps } from './styles';

/**
 * Phone map for the Sun tracker (MapLibre Native). It stays still, north up and centred on the
 * place, so the sun's path drawn over it lines up; the zoom buttons change the zoom.
 */
export function SunMap({ dark, latitude, longitude, zoom }: SunMapProps) {
  return (
    <Map
      style={{ flex: 1 }}
      mapStyle={mapStyleUrl(dark)}
      attribution
      attributionPosition={{ bottom: 6, left: 6 }}
      logo={false}
      dragPan={false}
      touchZoom={false}
      doubleTapZoom={false}
      doubleTapHoldZoom={false}
      touchRotate={false}
      touchPitch={false}>
      <Camera center={[longitude, latitude]} zoom={zoom} duration={200} />
    </Map>
  );
}
