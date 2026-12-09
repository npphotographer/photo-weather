import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sunPosition } from '@/lib/sun';
import { startTime, sunDay, zonedMidnight } from '@/lib/sun-path';
import { formatDay, formatTime } from '@/lib/time';
import { BackIcon } from '@/ui/icons';
import { HeightGraph, heightText, SunKey, SunPathMap, TimeSlider } from '@/ui/sun-tracker';
import { T } from '@/ui/text';
import { useTheme, PAGE_MAX_WIDTH } from '@/ui/theme';

const OVERLAY_GRAPH = Platform.OS === 'web';

/**
 * Sun tracker (approved mock-up 2026-12-08): one panel with the time and sun height, a time
 * slider with Play, the key, the street map with the day's sun path, and the sun height graph.
 * Opened from the Sun tracker button on any Forecast day, with that day's place and date.
 */
export default function SunTrackerScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  // Wide browser window: controls on the left, the map on the right, so the map fits on screen.
  const { width } = useWindowDimensions();
  const wide = OVERLAY_GRAPH && width >= 760;
  const p = useLocalSearchParams<{
    lat: string;
    lon: string;
    name?: string;
    day: string;
    tz?: string;
  }>();
  const lat = Number(p.lat);
  const lon = Number(p.lon);
  const tz = p.tz || 'Europe/London';
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(p.day)) ? String(p.day) : new Date().toISOString().slice(0, 10);
  const valid = Number.isFinite(lat) && Number.isFinite(lon);

  const day = useMemo(() => (valid ? sunDay(key, tz, lat, lon) : null), [valid, key, tz, lat, lon]);
  const [time, setTime] = useState(() => (day ? startTime(day) : 0));
  const sun = valid ? sunPosition(time, lat, lon) : null;
  const dateText = formatDay(zonedMidnight(key, tz) + 12 * 3600_000, tz);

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
            Sun tracker
          </T>
          <T muted style={{ fontSize: 12 }} numberOfLines={1}>
            {[p.name, dateText].filter(Boolean).join(' · ')}
          </T>
        </View>
      </View>

      {!day || !sun ? (
        <View style={[styles.card, { backgroundColor: t.card, padding: 14 }]}>
          <T>This place is missing its map position. Go back and open the Sun tracker again.</T>
        </View>
      ) : (
        <View style={[styles.card, { backgroundColor: t.card }, wide && { flexDirection: 'row' }]}>
          <View style={wide ? { width: 320 } : undefined}>
            <View style={{ padding: 14, paddingBottom: 10, gap: 8 }}>
              <View style={{ flexDirection: 'row' }}>
                <Stat value={formatTime(time, tz)} label="Time" />
                <Stat value={heightText(sun.altitude, time, day.apex.time)} label="Sun height" />
              </View>
              <TimeSlider day={day} time={time} tz={tz} onChange={setTime} />
            </View>
            <View
              style={{
                height: 1,
                backgroundColor: t.border,
                marginHorizontal: 14,
              }}
            />
            <SunKey />
          </View>
          <View style={wide ? { flex: 1 } : undefined}>
            {/* Web (Neil, 2026-12-09): the height graph sits on the map so both show at once. Phone app: below the map, for now. */}
            <SunPathMap
              day={day}
              time={time}
              latitude={lat}
              longitude={lon}
              overlay={OVERLAY_GRAPH ? <HeightGraph day={day} time={time} tz={tz} compact /> : undefined}
            />
            {!OVERLAY_GRAPH && (
              <View style={{ padding: 14 }}>
                <HeightGraph day={day} time={time} tz={tz} />
              </View>
            )}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 2 }}>
      <T w="bold" style={{ fontSize: 18 }}>
        {value}
      </T>
      <T muted style={{ fontSize: 11 }}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: 16,
    gap: 10,
    maxWidth: PAGE_MAX_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 4,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { borderRadius: 14, overflow: 'hidden' },
});
