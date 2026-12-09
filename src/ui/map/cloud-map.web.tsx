import 'maplibre-gl/dist/maplibre-gl.css';

import * as maplibregl from 'maplibre-gl';
import { useEffect, useRef } from 'react';

import { UK_BOUNDS } from '@/lib/cloud-grid';

import { CLOUD_MAX_ZOOM, CLOUD_MIN_ZOOM, mapStyleUrl, PLACE_DOT, type CloudMapProps } from './styles';

maplibregl.setWorkerUrl(new URL('/maplibre-gl-worker.js', window.location.origin).href);

const SOURCE = 'cloud';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * Browser map for the Cloud map (MapLibre GL JS): drag and scroll or pinch to zoom. The cloud
 * layers sit under the place names so towns stay readable.
 */
export function CloudMap({ dark, initial, place, shapes, paint, command, onView }: CloudMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const live = useRef({ shapes, paint, onView });
  live.current = { shapes, paint, onView };

  // Adds the cloud source and layers (again after every style change, which clears them).
  const addCloud = (m: maplibregl.Map) => {
    if (m.getSource(SOURCE)) return;
    m.addSource(SOURCE, { type: 'geojson', data: live.current.shapes ?? EMPTY });
    const labels = m.getStyle().layers.find((l) => l.type === 'symbol')?.id;
    for (const p of live.current.paint) {
      m.addLayer(
        {
          id: `cloud-${p.id}`,
          type: 'fill',
          source: SOURCE,
          paint: { 'fill-color': p.colour, 'fill-opacity': 0, 'fill-antialias': false },
        },
        labels,
      );
    }
    m.addSource('place', { type: 'geojson', data: { type: 'Point', coordinates: place } });
    m.addLayer({ id: 'place', type: 'circle', source: 'place', paint: PLACE_DOT });
    applyPaint(m);
  };

  const applyPaint = (m: maplibregl.Map) => {
    for (const p of live.current.paint) {
      const id = `cloud-${p.id}`;
      if (!m.getLayer(id)) continue;
      m.setLayoutProperty(id, 'visibility', p.opacity ? 'visible' : 'none');
      m.setPaintProperty(id, 'fill-color', p.colour);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (p.opacity) m.setPaintProperty(id, 'fill-opacity', p.opacity as any);
    }
  };

  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current,
      style: mapStyleUrl(dark),
      center: [initial.longitude, initial.latitude],
      zoom: initial.zoom,
      minZoom: CLOUD_MIN_ZOOM,
      maxZoom: CLOUD_MAX_ZOOM,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();
    const report = () => {
      const b = m.getBounds();
      live.current.onView([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
    };
    m.on('style.load', () => addCloud(m));
    m.on('load', report);
    m.on('moveend', report);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
    };
    // Created once; theme, data and paint changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // A full reload, so 'style.load' fires and the cloud layers go back on.
    map.current?.setStyle(mapStyleUrl(dark), { diff: false });
  }, [dark]);

  useEffect(() => {
    const src = map.current?.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
    src?.setData(shapes ?? EMPTY);
  }, [shapes]);

  useEffect(() => {
    if (map.current?.isStyleLoaded()) applyPaint(map.current);
  });

  useEffect(() => {
    const m = map.current;
    if (!m || !command) return;
    if (command.kind === 'uk') m.fitBounds(UK_BOUNDS, { padding: 10, duration: 400 });
    else m.easeTo({ zoom: m.getZoom() + (command.kind === 'in' ? 1 : -1), duration: 250 });
  }, [command]);

  return <div ref={box} style={{ position: 'absolute', inset: 0 }} />;
}
