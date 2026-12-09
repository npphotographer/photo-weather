import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Bounds, CloudLayer } from '@/lib/cloud-grid';
import { activeProvider } from '@/lib/providers';
import { zonedMidnight } from '@/lib/sun-path';
import { formatTime } from '@/lib/time';

import { CLOUD_COLOURS, CloudKeys, CloudMapPanel, HourSlider, type LayersOn } from './cloud-map';
import { WEB_LAYOUT } from './platform';
import { T } from './text';
import { useTheme } from './theme';
import { useCloudGrid } from './use-cloud-grid';

const HOUR = 3600_000;
/** Opening zoom: the place and the country round it, about 200 km across on a phone. */
const START_ZOOM = 7;

/**
 * The Cloud map itself (approved mock-up 2026-12-08): time and a one-hour time slider, the
 * Low / Mid / High key buttons (each switches its layer; the slider takes the colour of the last
 * one switched on), and a zoomable map of forecast cloud. Opens in place on the Forecast page
 * (Neil, 2026-12-09), and is also the body of the /cloud-map page.
 */
export function CloudMapView({ lat, lon, dayKey, tz }: { lat: number; lon: number; dayKey: string; tz: string }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  // Wide browser window: controls on the left, the map on the right (as the Sun tracker).
  const wide = WEB_LAYOUT && width >= 760;
  const valid = Number.isFinite(lat) && Number.isFinite(lon);
  const midnight = zonedMidnight(dayKey, tz);

  // Today opens at the current hour; other days at 10:00, as in the mock-up.
  const [hour, setHour] = useState(() => {
    const now = Math.floor((Date.now() - midnight) / HOUR);
    return now >= 0 && now < 24 ? now : 10;
  });
  const [on, setOn] = useState<LayersOn>({ low: true, mid: true, high: true });
  const [last, setLast] = useState<CloudLayer>('low');
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const cloud = useCloudGrid(valid ? bounds : null, dayKey, tz);

  if (!valid) {
    return (
      <View style={[styles.card, { backgroundColor: t.card, padding: 14 }]}>
        <T>This place is missing its map position, so the Cloud map can&apos;t open.</T>
      </View>
    );
  }

  const toggle = (layer: CloudLayer) => {
    if (!on[layer]) setLast(layer);
    setOn({ ...on, [layer]: !on[layer] });
  };
  const sliderColour = CLOUD_COLOURS[t.dark ? 'night' : 'day'][last].accent;

  return (
    <View style={[styles.card, { backgroundColor: t.card }, wide && { flexDirection: 'row' }]}>
      <View style={wide ? { width: 320 } : undefined}>
        <View style={{ padding: 14, paddingBottom: 6, gap: 4 }}>
          <View style={{ alignItems: 'center', gap: 2 }}>
            <T w="bold" style={{ fontSize: 18 }}>
              {formatTime(midnight + hour * HOUR, tz)}
            </T>
            <T muted style={{ fontSize: 11 }}>
              Time
            </T>
          </View>
          <HourSlider hour={hour} midnight={midnight} tz={tz} colour={sliderColour} onChange={setHour} />
        </View>
        <View style={{ height: 1, backgroundColor: t.border, marginHorizontal: 14 }} />
        <CloudKeys on={on} onToggle={toggle} />
        {wide && <Credit />}
      </View>
      <View style={wide ? { flex: 1 } : undefined}>
        <CloudMapPanel
          initial={{ latitude: lat, longitude: lon, zoom: START_ZOOM }}
          place={[lon, lat]}
          shapes={cloud.shapes}
          hour={hour}
          on={on}
          loading={cloud.loading}
          error={cloud.error}
          retry={cloud.retry}
          onView={setBounds}
        />
        {!wide && <Credit />}
      </View>
    </View>
  );
}

function Credit() {
  return (
    <T muted style={{ fontSize: 11, paddingHorizontal: 14, paddingVertical: 10 }}>
      {`${activeProvider().attribution.text} (CC BY 4.0), DWD ICON and ECMWF models`}
    </T>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
});
