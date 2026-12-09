import 'maplibre-gl/dist/maplibre-gl.css';

import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { mapStyleUrl, type PickMapProps } from './styles';

// The map's background worker is served as its own file (copied to public/ on install),
// because the app bundler can't include it.
maplibregl.setWorkerUrl(new URL('/maplibre-gl-worker.js', window.location.origin).href);

/** Browser map (MapLibre GL JS). Scroll or pinch to zoom, drag to pan; the pin stays in the centre. */
export function PickMap({ dark, initial, onCenter }: PickMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const cb = useRef(onCenter);
  cb.current = onCenter;

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: mapStyleUrl(dark),
      center: [initial.longitude, initial.latitude],
      zoom: initial.zoom,
      pitchWithRotate: false,
      attributionControl: { compact: true },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    const report = () => {
      const c = m.getCenter();
      cb.current(c.lat, c.lng);
    };
    m.on('load', report);
    m.on('moveend', report);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // Created once; theme changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    map.current?.setStyle(mapStyleUrl(dark));
  }, [dark]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
