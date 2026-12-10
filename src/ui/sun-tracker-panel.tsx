import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { sunPosition } from '@/lib/sun';
import { startTime, sunDay } from '@/lib/sun-path';
import { formatTime } from '@/lib/time';

import { HeightGraph, heightText, SunKey, SunPathMap, TimeSlider } from './sun-tracker';
import { WEB_LAYOUT } from './platform';
import { T } from './text';
import { useTheme } from './theme';

const WEB = WEB_LAYOUT;

/**
 * The Sun tracker itself (approved mock-up 2026-12-08): time slider with Play, the key, the street
 * map with the day's sun path, and the sun height graph. Opens in place on the Forecast page
 * (Neil, 2026-12-09), and is also the body of the /sun-tracker page.
 *
 * Phone app (Neil, 2026-12-09): the bar above the map is kept slim, with the time and sun height
 * shown on the map, so the height graph below the map comes up into view.
 */
export function SunTrackerPanel({ lat, lon, dayKey, tz }: { lat: number; lon: number; dayKey: string; tz: string }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  // Wide browser window: controls on the left, the map on the right, so the map fits on screen.
  const wide = WEB && width >= 760;
  const valid = Number.isFinite(lat) && Number.isFinite(lon);
  // The point in the middle of the map: the place at first, then wherever the map is moved to
  // (Neil, 2026-12-10). Worked out to about 10 m, so tiny moves don't redraw the path.
  const [spot, setSpot] = useState({ lat, lon });
  const onCentre = useCallback((la: number, lo: number) => {
    const r = (v: number) => Math.round(v * 1e4) / 1e4;
    setSpot((p) => (p.lat === r(la) && p.lon === r(lo) ? p : { lat: r(la), lon: r(lo) }));
  }, []);
  const day = useMemo(() => (valid ? sunDay(dayKey, tz, spot.lat, spot.lon) : null), [valid, dayKey, tz, spot.lat, spot.lon]);
  const [time, setTime] = useState(() => (day ? startTime(day) : 0));
  const sun = valid ? sunPosition(time, spot.lat, spot.lon) : null;

  if (!day || !sun) {
    return (
      <View style={[styles.card, { backgroundColor: t.card, padding: 14 }]}>
        <T>This place is missing its map position, so the Sun tracker can&apos;t open.</T>
      </View>
    );
  }

  const height = heightText(sun.altitude, time, day.apex.time);

  return (
    <View style={[styles.card, { backgroundColor: t.card }, wide && { flexDirection: 'row' }]}>
      <View style={wide ? { width: 320 } : undefined}>
        <View style={WEB ? { padding: 14, paddingBottom: 10, gap: 8 } : { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 2 }}>
          {WEB && (
            <View style={{ flexDirection: 'row' }}>
              <Stat value={formatTime(time, tz)} label="Time" />
              <Stat value={height} label="Sun height" />
            </View>
          )}
          <TimeSlider day={day} time={time} tz={tz} onChange={setTime} compact={!WEB} />
        </View>
        <View style={{ height: 1, backgroundColor: t.border, marginHorizontal: 14 }} />
        <SunKey />
      </View>
      <View style={wide ? { flex: 1 } : undefined}>
        {/* Web: the height graph sits on the map. Phone: time and height on the map, graph below. */}
        <SunPathMap
          day={day}
          time={time}
          latitude={lat}
          longitude={lon}
          onCentre={onCentre}
          overlay={WEB ? <HeightGraph day={day} time={time} tz={tz} compact /> : <MapStat time={formatTime(time, tz)} height={height} />}
          overlayFit={!WEB}
        />
        {!WEB && (
          <View style={{ padding: 14, paddingTop: 10 }}>
            <HeightGraph day={day} time={time} tz={tz} />
          </View>
        )}
      </View>
    </View>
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

/** Time and sun height, in the corner of the phone map. */
function MapStat({ time, height }: { time: string; height: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }} accessibilityLabel={`${time}, sun height ${height}`}>
      <T w="bold" style={{ fontSize: 16 }}>
        {time}
      </T>
      <T muted style={{ fontSize: 13 }}>
        {/\d/.test(height) ? `Sun ${height} high` : height}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, overflow: 'hidden' },
});
