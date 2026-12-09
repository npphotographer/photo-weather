import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { cloudProp, CLOUD_LAYERS, HOURS_IN_DAY, type Bounds, type CloudLayer } from '@/lib/cloud-grid';
import { formatTime } from '@/lib/time';
import { CloudMap } from '@/ui/map/cloud-map';
import type { CloudMapCommand, MapView } from '@/ui/map/styles';
import { useMapTouch } from '@/ui/page';
import { T } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const HOUR = 3600_000;

/**
 * Layer colours. Day: from the approved Cloud map mock-up (low darkest, high palest). Night: the
 * same order turned round for the dark map (low brightest), so thick low cloud always stands out.
 * `swatch` fills the key, `accent` is the button border and slider colour, `max` the opacity at 100%.
 */
export const CLOUD_COLOURS: Record<'day' | 'night', Record<CloudLayer, { swatch: string; accent: string; max: number }>> = {
  day: {
    low: { swatch: '#3f4a58', accent: '#3f4a58', max: 0.75 },
    mid: { swatch: '#8a96a6', accent: '#6f7c8d', max: 0.7 },
    high: { swatch: '#c9d6e6', accent: '#7f9cc4', max: 0.75 },
  },
  night: {
    low: { swatch: '#f1f4f8', accent: '#e6eaf0', max: 0.8 },
    mid: { swatch: '#aab6c6', accent: '#a3afbf', max: 0.7 },
    high: { swatch: '#8fb0dd', accent: '#8fb0dd', max: 0.6 },
  },
};

export const LAYER_LABEL: Record<CloudLayer, string> = { low: 'Low', mid: 'Mid', high: 'High' };

/**
 * Height each layer covers, shown under its button (Neil, 2026-12-09: helps judge whether building
 * tops are affected). These are the bands the weather data itself uses (Open-Meteo: low cloud and
 * fog up to 3 km, mid 3 to 8 km, high above 8 km).
 */
export const LAYER_HEIGHT: Record<CloudLayer, string> = { low: 'Ground to 3 km', mid: '3 to 8 km', high: 'Above 8 km' };

export type LayersOn = Record<CloudLayer, boolean>;

/** Three key buttons: each switches its layer on or off (approved mock-up). */
export function CloudKeys({ on, onToggle }: { on: LayersOn; onToggle: (layer: CloudLayer) => void }) {
  const t = useTheme();
  const colours = CLOUD_COLOURS[t.dark ? 'night' : 'day'];
  return (
    <View style={styles.keys}>
      {CLOUD_LAYERS.map((id) => {
        const active = on[id];
        return (
          <View key={id} style={{ flex: 1, gap: 4 }}>
            <Pressable
              onPress={() => onToggle(id)}
              accessibilityRole="switch"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${LAYER_LABEL[id]} cloud, ${LAYER_HEIGHT[id]}`}
              style={[
                styles.key,
                {
                  borderColor: active ? colours[id].accent : t.border,
                  backgroundColor: active ? t.cardSolid : 'transparent',
                },
              ]}>
              <View style={[styles.swatch, { backgroundColor: colours[id].swatch, opacity: active ? 1 : 0.35 }]} />
              <T w="semibold" style={{ fontSize: 12, color: active ? t.text : t.muted }}>
                {LAYER_LABEL[id]}
              </T>
            </Pressable>
            <T muted style={{ fontSize: 11, textAlign: 'center' }}>
              {LAYER_HEIGHT[id]}
            </T>
          </View>
        );
      })}
    </View>
  );
}

/** Time slider in one-hour steps through the whole day (00:00 to 23:00). */
export function HourSlider({
  hour,
  midnight,
  tz,
  colour,
  onChange,
}: {
  hour: number;
  midnight: number;
  tz: string;
  colour: string;
  onChange: (hour: number) => void;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const last = HOURS_IN_DAY - 1;
  const frac = hour / last;
  const startX = useRef(0);
  const live = useRef({ width, onChange });
  live.current = { width, onChange };

  const pan = useMemo(() => {
    const snap = (x: number) => Math.round(Math.min(1, Math.max(0, x / Math.max(1, live.current.width))) * last);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        live.current.onChange(snap(startX.current));
      },
      onPanResponderMove: (_e, g) => live.current.onChange(snap(startX.current + g.dx)),
    });
  }, [last]);

  const at = (h: number) => formatTime(midnight + h * HOUR, tz);

  return (
    <View style={{ gap: 2 }}>
      <View
        style={styles.track}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Time of day"
        accessibilityValue={{ text: at(hour) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.min(last, Math.max(0, hour + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
        {...pan.panHandlers}>
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: t.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)' }]}>
          <View style={{ width: `${frac * 100}%`, height: '100%', backgroundColor: colour, borderRadius: 3 }} />
        </View>
        <View
          pointerEvents="none"
          style={[styles.thumb, { left: frac * (width - 22), borderColor: colour, backgroundColor: '#ffffff' }]}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 12, last].map((h) => (
          <T key={h} muted style={{ fontSize: 11 }}>
            {at(h)}
          </T>
        ))}
      </View>
    </View>
  );
}

/** The zoomable map with the cloud layers, zoom and UK buttons, and a loading or error note. */
export function CloudMapPanel({
  initial,
  place,
  shapes,
  hour,
  on,
  loading,
  error,
  retry,
  onView,
}: {
  initial: MapView;
  place: [number, number];
  shapes: GeoJSON.FeatureCollection | null;
  hour: number;
  on: LayersOn;
  loading: boolean;
  error: string | null;
  retry: () => void;
  onView: (b: Bounds) => void;
}) {
  const t = useTheme();
  const [size, setSize] = useState(0);
  const [command, setCommand] = useState<CloudMapCommand | null>(null);
  const colours = CLOUD_COLOURS[t.dark ? 'night' : 'day'];
  const touch = useMapTouch();
  const send = (kind: CloudMapCommand['kind']) => setCommand((c) => ({ kind, n: (c?.n ?? 0) + 1 }));

  // Drawn bottom to top: high, mid, then low on top (as in the mock-up).
  const paint = (['high', 'mid', 'low'] as CloudLayer[]).map((id) => ({
    id,
    colour: colours[id].swatch,
    opacity: on[id]
      ? ['interpolate', ['linear'], ['coalesce', ['get', cloudProp(id, hour)], 0], 0, 0, 10, 0, 100, colours[id].max]
      : null,
  }));

  return (
    <View
      onLayout={(e) => setSize(e.nativeEvent.layout.width)}
      {...touch}
      style={{ width: '100%', aspectRatio: 1, backgroundColor: t.dark ? '#2a3545' : '#eceae4' }}
      accessibilityLabel="Map with forecast cloud layers. Drag to move, pinch to zoom.">
      {size > 0 && (
        <CloudMap dark={t.dark} initial={initial} place={place} shapes={shapes} paint={paint} command={command} onView={onView} />
      )}
      <View style={styles.zoom}>
        <MapButton label="Zoom in" text="+" big onPress={() => send('in')} />
        <MapButton label="Zoom out" text="−" big onPress={() => send('out')} />
        <MapButton label="Show whole UK" text="UK" onPress={() => send('uk')} />
      </View>
      {(loading || error) && (
        <Pressable
          disabled={!error}
          onPress={retry}
          accessibilityRole={error ? 'button' : undefined}
          style={[styles.status, { backgroundColor: t.dark ? 'rgba(20,21,24,0.88)' : 'rgba(255,255,255,0.92)', borderColor: t.border }]}>
          {loading && <ActivityIndicator size="small" color={t.accent} />}
          <T style={{ fontSize: 12, flexShrink: 1 }}>{error ? `${error} Tap to try again.` : 'Loading cloud…'}</T>
        </Pressable>
      )}
    </View>
  );
}

function MapButton({ label, text, big, onPress }: { label: string; text: string; big?: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.mapButton, { backgroundColor: t.dark ? 'rgba(20,21,24,0.85)' : 'rgba(255,255,255,0.9)', borderColor: t.border }]}>
      <T w={big ? 'semibold' : 'bold'} style={{ fontSize: big ? 22 : 12, lineHeight: big ? 24 : 14 }}>
        {text}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  keys: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingVertical: 10 },
  key: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 40,
    borderRadius: 20,
    borderWidth: 2,
  },
  swatch: { width: 16, height: 10, borderRadius: 3 },
  track: { height: 44, justifyContent: 'center' },
  rail: { height: 6, borderRadius: 3, overflow: 'hidden' },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3, top: 11 },
  zoom: { position: 'absolute', right: 10, top: 10, gap: 6 },
  mapButton: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  status: {
    position: 'absolute',
    left: 10,
    top: 10,
    maxWidth: '75%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
