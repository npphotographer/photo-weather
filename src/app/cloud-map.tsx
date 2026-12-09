import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { activeProvider } from '@/lib/providers';
import type { Bounds, CloudLayer } from '@/lib/cloud-grid';
import { zonedMidnight } from '@/lib/sun-path';
import { dayKey, formatDay, formatTime } from '@/lib/time';
import { CLOUD_COLOURS, CloudKeys, CloudMapPanel, HourSlider, type LayersOn } from '@/ui/cloud-map';
import { BackIcon } from '@/ui/icons';
import { T } from '@/ui/text';
import { PAGE_MAX_WIDTH, useTheme } from '@/ui/theme';
import { useCloudGrid } from '@/ui/use-cloud-grid';

const HOUR = 3600_000;
/** Opening zoom: the place and the country round it, about 200 km across on a phone. */
const START_ZOOM = 7;

/**
 * Cloud map (approved mock-up 2026-12-08, build stage 4): time and a one-hour time slider, the
 * Low / Mid / High key buttons (each switches its layer; the slider takes the colour of the last
 * one switched on), and a zoomable map of forecast cloud. Opened from the Cloud map button on
 * any Forecast day, with that day's place and date.
 */
export default function CloudMapScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Wide browser window: controls on the left, the map on the right (as the Sun tracker).
  const wide = Platform.OS === 'web' && width >= 760;
  const p = useLocalSearchParams<{ lat: string; lon: string; name?: string; day: string; tz?: string }>();
  const lat = Number(p.lat);
  const lon = Number(p.lon);
  const tz = p.tz || 'Europe/London';
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(p.day)) ? String(p.day) : dayKey(Date.now(), tz);
  const valid = Number.isFinite(lat) && Number.isFinite(lon);
  const midnight = zonedMidnight(key, tz);

  // Today opens at the current hour; other days at 10:00, as in the mock-up.
  const [hour, setHour] = useState(() => {
    const now = Math.floor((Date.now() - midnight) / HOUR);
    return now >= 0 && now < 24 ? now : 10;
  });
  const [on, setOn] = useState<LayersOn>({ low: true, mid: true, high: true });
  const [last, setLast] = useState<CloudLayer>('low');
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const cloud = useCloudGrid(valid ? bounds : null, key, tz);

  const toggle = (layer: CloudLayer) => {
    if (!on[layer]) setLast(layer);
    setOn({ ...on, [layer]: !on[layer] });
  };
  const sliderColour = CLOUD_COLOURS[t.dark ? 'night' : 'day'][last].accent;
  const dateText = formatDay(midnight + 12 * HOUR, tz);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.header}>
        <Pressable
          onPress={back}
          accessibilityRole="button"
          accessibilityLabel="Back to forecast"
          style={[styles.back, { backgroundColor: t.card }]}>
          <BackIcon size={20} color={t.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <T w="bold" style={{ fontSize: 20, color: t.onBg }}>
            Cloud map
          </T>
          <T muted style={{ fontSize: 12 }} numberOfLines={1}>
            {[p.name ? `Around ${p.name}` : null, dateText].filter(Boolean).join(' · ')}
          </T>
        </View>
      </View>

      {!valid ? (
        <View style={[styles.card, { backgroundColor: t.card, padding: 14 }]}>
          <T>This place is missing its map position. Go back and open the Cloud map again.</T>
        </View>
      ) : (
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
      )}
    </ScrollView>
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
  page: { paddingHorizontal: 16, gap: 10, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 4 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 14, overflow: 'hidden' },
});
