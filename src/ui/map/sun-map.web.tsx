import 'maplibre-gl/dist/maplibre-gl.css';

import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { mapStyleUrl, type SunMapProps } from './styles';

maplibregl.setWorkerUrl(new URL('/maplibre-gl-worker.js', window.location.origin).href);

/**
 * Browser map for the Sun tracker (MapLibre GL JS). Drag, scroll or pinch to look around
 * (Neil, 2026-12-09); it stays north up so the sun's path, drawn over it, keeps its bearings.
 */
export function SunMap({ dark, latitude, longitude, zoom, onMove, control }: SunMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const cb = useRef(onMove);
  cb.current = onMove;

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: mapStyleUrl(dark),
      center: [longitude, latitude],
      zoom,
      minZoom: 3,
      maxZoom: 19,
      dragRotate: false,
      pitchWithRotate: false,
      // The credit is shown as a line under the map instead, clear of the buttons (Neil, 2026-12-09).
      attributionControl: false,
    });
    m.touchZoomRotate.disableRotation();
    m.keyboard.disableRotation();
    const report = () => {
      const c = m.getCenter();
      cb.current({ latitude: c.lat, longitude: c.lng, zoom: m.getZoom() });
    };
    m.on('move', report);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // Created once; theme and place changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setStyle(mapStyleUrl(dark));
  }, [dark]);

  useEffect(() => {
    control.current = {
      zoomBy: (d) => (d > 0 ? map.current?.zoomIn({ duration: 200 }) : map.current?.zoomOut({ duration: 200 })),
      recentre: () => map.current?.easeTo({ center: [longitude, latitude], duration: 300 }),
    };
    return () => {
      control.current = null;
    };
  }, [control, latitude, longitude]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
