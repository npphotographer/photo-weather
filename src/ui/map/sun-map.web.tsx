import 'maplibre-gl/dist/maplibre-gl.css';

import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { mapStyleUrl, type SunMapProps } from './styles';

maplibregl.setWorkerUrl(new URL('/maplibre-gl-worker.js', window.location.origin).href);

/**
 * Browser map for the Sun tracker (MapLibre GL JS). It stays still, north up and centred on the
 * place, so the sun's path drawn over it lines up; the zoom buttons change the zoom.
 */
export function SunMap({ dark, latitude, longitude, zoom }: SunMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: mapStyleUrl(dark),
      center: [longitude, latitude],
      zoom,
      interactive: false,
      attributionControl: { compact: true },
    });
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // Created once; theme, place and zoom changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setStyle(mapStyleUrl(dark));
  }, [dark]);

  useEffect(() => {
    map.current?.easeTo({ center: [longitude, latitude], zoom, duration: 200 });
  }, [latitude, longitude, zoom]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
