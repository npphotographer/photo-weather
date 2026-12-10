import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Linking, PanResponder, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';

import { arcPieces, circlePath, HORIZON, onCircle, STEP, type PathPoint, type SunDay } from '@/lib/sun-path';
import { sunPosition } from '@/lib/sun';
import { formatTime } from '@/lib/time';
import { SunMap } from '@/ui/map/sun-map';
import { offsetFromCentre, type MapCamera, type SunMapControl } from '@/ui/map/styles';
import { useMapTouch } from '@/ui/page';
import { WEB_LAYOUT } from '@/ui/platform';
import { FONT, T } from '@/ui/text';
import { C, useTheme } from '@/ui/theme';

/**
 * The sun's path is drawn on top of the map, always round the centre (Neil, 2026-12-10: the point
 * stays in the middle and the map moves under it). Because the drawing no longer moves with the
 * streets, the phone doesn't need the map to draw it (the old way, still in sun-map.tsx).
 */
const NATIVE_DRAW = false;

/** Street level: the map opens here. */
const START_ZOOM = 15;

/** Colours from the approved Sun tracker mock-up (2026-12-08). */
export const SUN_COLOURS = {
  arc: '#f2c230',
  golden: '#e98a1b',
  blue: C.blue,
  sunrise: '#2f9e4f',
  sunset: '#c8352e',
  here: '#1f6fd1',
};

/** Height of the sun as a short phrase: "15°", or "Not risen" / "Set" when it's below the horizon. */
export function heightText(altitude: number, time: number, apexTime: number): string {
  if (altitude > HORIZON) return `${Math.max(0, Math.round(altitude))}°`;
  return time < apexTime ? 'Not risen' : 'Set';
}

/** The street map with the day's sun path, sunrise and sunset lines, and the sun at `time`. */
export function SunPathMap({
  day,
  time,
  latitude,
  longitude,
  overlay,
  overlayFit,
  onCentre,
}: {
  day: SunDay;
  time: number;
  /** The place: the map opens on it, and the re-centre button goes back to it. */
  latitude: number;
  longitude: number;
  /** The point under the centre of the map, once the map comes to rest after a move. */
  onCentre?: (latitude: number, longitude: number) => void;
  /** Shown in a small card at the top left of the map (the height graph, on the web). */
  overlay?: ReactNode;
  /** The overlay card shrinks to fit what's in it (phone: time and sun height). */
  overlayFit?: boolean;
}) {
  const t = useTheme();
  const [size, setSize] = useState(0);
  const control = useRef<SunMapControl | null>(null);
  const [cam, setCamNow] = useState<MapCamera>({ latitude, longitude, zoom: START_ZOOM });
  // The map reports every frame while it moves; redraw the path at most once a frame.
  const pending = useRef<MapCamera | null>(null);
  const centre = useRef(onCentre);
  centre.current = onCentre;
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const setCam = useCallback((c: MapCamera) => {
    // The path is worked out again for the new centre once the map stops.
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => centre.current?.(c.latitude, c.longitude), 120);
    const first = pending.current === null;
    pending.current = c;
    if (first)
      requestAnimationFrame(() => {
        if (pending.current) setCamNow(pending.current);
        pending.current = null;
      });
  }, []);
  const touch = useMapTouch();
  const onLayout = (e: LayoutChangeEvent) => setSize(e.nativeEvent.layout.width);

  const s = size;
  // The point stays in the middle; moving the map moves the place under it (Neil, 2026-12-10).
  const off = offsetFromCentre({ latitude, longitude }, cam);
  const cx = s / 2;
  const cy = s / 2;
  const away = Math.hypot(off.dx, off.dy) > 4;
  useEffect(() => () => {
    if (settle.current) clearTimeout(settle.current);
  }, []);
  const r = s * 0.39;
  const pieces = useMemo(() => arcPieces(day.points), [day]);
  const sun = sunPosition(time, cam.latitude, cam.longitude);
  const up = sun.altitude > HORIZON;
  const ink = t.dark ? '#eef0f2' : '#1c2430';
  const end = (bearing: number | null) => (bearing === null ? null : onCircle(bearing, r + 12, cx, cy));
  const rise = end(day.riseBearing);
  const set = end(day.setBearing);
  const now = onCircle(sun.azimuth, r, cx, cy);
  // Outside the arc, clear of the sun's own marker when it's at its highest.
  const apex = onCircle(day.apex.azimuth, r + 27, cx, cy);
  const paths = (runs: PathPoint[][]) => runs.map((p) => circlePath(p, r, cx, cy));
  const halo = t.dark ? '#1e2023' : '#ffffff';
  const nativePath = useMemo(
    () => (NATIVE_DRAW ? { day, time, size: s, ink, halo, colours: SUN_COLOURS } : undefined),
    [day, time, s, ink, halo],
  );

  return (
    <>
      <View
        onLayout={onLayout}
        {...touch}
        style={{
          width: '100%',
          aspectRatio: 1,
          overflow: 'hidden',
          backgroundColor: t.dark ? '#2a3545' : '#eceae4',
        }}
        accessibilityLabel={`Street map with the sun's path for the day. Sun ${up ? 'to the ' + compassWord(sun.azimuth) : 'below the horizon'}.`}>
        {s > 0 && (
          <SunMap
            dark={t.dark}
            latitude={latitude}
            longitude={longitude}
            zoom={START_ZOOM}
            onMove={setCam}
            control={control}
            path={nativePath}
          />
        )}
        {s > 0 && !NATIVE_DRAW && (
          <Svg width={s} height={s} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Circle cx={cx} cy={cy} r={r} fill="none" stroke={ink} strokeOpacity={0.25} strokeDasharray="3 5" />
            <SvgText x={cx} y={cy - r - 6} textAnchor="middle" fontSize={11} fontFamily={FONT.semibold} fill={ink}>
              N
            </SvgText>
            {rise && <Line x1={cx} y1={cy} x2={rise.x} y2={rise.y} stroke={SUN_COLOURS.sunrise} strokeWidth={2.5} strokeDasharray="6 4" />}
            {set && <Line x1={cx} y1={cy} x2={set.x} y2={set.y} stroke={SUN_COLOURS.sunset} strokeWidth={2.5} strokeDasharray="6 4" />}
            {paths(pieces.blue).map((d, i) => (
              <Path key={`b${i}`} d={d} fill="none" stroke={SUN_COLOURS.blue} strokeWidth={7} strokeLinecap="round" />
            ))}
            {paths(pieces.up).map((d, i) => (
              <Path key={`u${i}`} d={d} fill="none" stroke={SUN_COLOURS.arc} strokeWidth={5} strokeLinecap="round" />
            ))}
            {paths(pieces.golden).map((d, i) => (
              <Path key={`g${i}`} d={d} fill="none" stroke={SUN_COLOURS.golden} strokeWidth={7} strokeLinecap="round" />
            ))}
            {up && <Line x1={cx} y1={cy} x2={now.x} y2={now.y} stroke={ink} strokeWidth={2.5} />}
            {up && <Circle cx={now.x} cy={now.y} r={10} fill={SUN_COLOURS.arc} stroke={ink} strokeWidth={2} />}
            {day.apex.altitude > HORIZON &&
              // Drawn twice: a soft halo first so the number reads over any street.
              [t.dark ? '#1e2023' : '#ffffff', ink].map((colour, i) => (
                <SvgText
                  key={i}
                  x={apex.x}
                  y={apex.y + 5}
                  textAnchor="middle"
                  fontSize={13}
                  fontFamily={FONT.bold}
                  fill={colour}
                  stroke={i ? undefined : colour}
                  strokeWidth={i ? 0 : 3}>
                  {`${Math.round(day.apex.altitude)}°`}
                </SvgText>
              ))}
            <Circle cx={cx} cy={cy} r={7} fill={SUN_COLOURS.here} stroke="#ffffff" strokeWidth={3} />
          </Svg>
        )}
        {overlay && s > 0 && (
          <View
            style={[
              styles.overlay,
              {
                width: overlayFit ? undefined : Math.min(220, Math.max(150, s * 0.4)),
                backgroundColor: t.dark ? 'rgba(20,21,24,0.85)' : 'rgba(255,255,255,0.88)',
                borderColor: t.border,
              },
            ]}>
            {overlay}
          </View>
        )}
        <View style={styles.zoom}>
          {away && <RecentreButton onPress={() => control.current?.recentre()} />}
          <ZoomButton label="Zoom in" sign="+" onPress={() => control.current?.zoomBy(1)} />
          <ZoomButton label="Zoom out" sign="−" onPress={() => control.current?.zoomBy(-1)} />
        </View>
      </View>
      <MapCredit />
    </>
  );
}

function compassWord(bearing: number): string {
  return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(bearing / 45) % 8];
}

/** OpenFreeMap / OpenMapTiles / OpenStreetMap credit, as a line under the map so it never hides the buttons (Neil, 2026-12-09). */
function MapCredit() {
  const t = useTheme();
  const link = (label: string, url: string) => (
    <T muted style={{ fontSize: 11, textDecorationLine: 'underline' }} onPress={() => Linking.openURL(url)}>
      {label}
    </T>
  );
  return (
    <T muted style={[styles.credit, { borderTopColor: t.border }]}>
      {link('OpenFreeMap', 'https://openfreemap.org/')} {link('© OpenMapTiles', 'https://www.openmaptiles.org/')} Data from{' '}
      {link('OpenStreetMap', 'https://www.openstreetmap.org/copyright')}
    </T>
  );
}

function RecentreButton({ onPress }: { onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Back to the place"
      style={[styles.zoomButton, { backgroundColor: t.cardSolid, borderColor: t.border }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={t.text} strokeWidth={2} strokeLinecap="round">
        <Circle cx={12} cy={12} r={6} />
        <Circle cx={12} cy={12} r={1.5} fill={t.text} />
        <Path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
      </Svg>
    </Pressable>
  );
}

function ZoomButton({ label, sign, onPress }: { label: string; sign: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.zoomButton, { backgroundColor: t.cardSolid, borderColor: t.border }]}>
      <T w="semibold" style={{ fontSize: 20, lineHeight: 22 }}>
        {sign}
      </T>
    </Pressable>
  );
}

/**
 * Four-item key: Golden, Blue, Sunrise, Sunset. One line in the phone app, stacked one per
 * line in the browser (Neil, 2026-12-09).
 */
export function SunKey() {
  const items: { label: string; colour: string; dashed?: boolean }[] = [
    { label: 'Golden', colour: SUN_COLOURS.golden },
    { label: 'Blue', colour: SUN_COLOURS.blue },
    { label: 'Sunrise', colour: SUN_COLOURS.sunrise, dashed: true },
    { label: 'Sunset', colour: SUN_COLOURS.sunset, dashed: true },
  ];
  return (
    <View style={[styles.key, KEY_ONE_LINE && styles.keyRow]}>
      {items.map((k) => (
        <View key={k.label} style={styles.keyItem}>
          {k.dashed ? (
            <Svg width={14} height={6}>
              <Line x1={0} y1={3} x2={14} y2={3} stroke={k.colour} strokeWidth={2} strokeDasharray="4 2" />
            </Svg>
          ) : (
            <View
              style={{
                width: 14,
                height: 6,
                borderRadius: 3,
                backgroundColor: k.colour,
              }}
            />
          )}
          <T muted style={{ fontSize: 12 }}>
            {k.label}
          </T>
        </View>
      ))}
    </View>
  );
}

/** The phone app keeps the key on one line; the browser stacks it. */
const KEY_ONE_LINE = !WEB_LAYOUT;

/** Time slider: drag the handle, or Play to watch the sun move across the day. */
export function TimeSlider({
  day,
  time,
  tz,
  onChange,
  compact,
}: {
  day: SunDay;
  time: number;
  tz: string;
  onChange: (time: number) => void;
  /** Slimmer, for the phone app (Neil, 2026-12-09). */
  compact?: boolean;
}) {
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const [playing, setPlaying] = useState(false);
  const span = day.to - day.from;
  const frac = Math.min(1, Math.max(0, (time - day.from) / span));
  const startX = useRef(0);
  const live = useRef({ width, onChange, day });
  live.current = { width, onChange, day };
  const timeRef = useRef(time);
  timeRef.current = time;

  const snap = (x: number) => {
    const { width: w, day: d } = live.current;
    const f = Math.min(1, Math.max(0, x / Math.max(1, w)));
    return d.from + Math.round((f * (d.to - d.from)) / STEP) * STEP;
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          setPlaying(false);
          startX.current = e.nativeEvent.locationX;
          live.current.onChange(snap(startX.current));
        },
        onPanResponderMove: (_e, g) => live.current.onChange(snap(startX.current + g.dx)),
      }),
    [],
  );

  // Play: the whole range in about eight seconds, stopping at the end.
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => {
        const next = timeRef.current + STEP;
        if (next >= day.to) {
          live.current.onChange(day.to);
          setPlaying(false);
        } else live.current.onChange(next);
      },
      Math.max(20, 8000 / (span / STEP)),
    );
    return () => clearInterval(id);
  }, [playing, day, span]);

  const play = () => {
    if (!playing && time >= day.to) onChange(day.from);
    setPlaying(!playing);
  };

  const nudge = (by: number) => onChange(Math.min(day.to, Math.max(day.from, time + by)));
  const mid = day.from + Math.round(span / 2 / 3600_000) * 3600_000;

  return (
    <View style={{ gap: compact ? 0 : 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: compact ? 10 : 12 }}>
        <Pressable
          onPress={play}
          accessibilityRole="button"
          accessibilityLabel={playing ? 'Pause' : 'Play the sun across the day'}
          hitSlop={compact ? 4 : undefined}
          style={[styles.play, compact && styles.playSmall, { backgroundColor: C.golden }]}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            {playing ? <Path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="#1c2430" /> : <Path d="M8 5l11 7-11 7z" fill="#1c2430" />}
          </Svg>
        </Pressable>
        <View
          style={styles.track}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Time of day"
          accessibilityValue={{ text: formatTime(time, tz) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 15 * 60_000 : -15 * 60_000)}
          {...pan.panHandlers}>
          <View
            pointerEvents="none"
            style={[
              styles.rail,
              {
                backgroundColor: t.dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)',
              },
            ]}>
            <View
              style={{
                width: `${frac * 100}%`,
                height: '100%',
                backgroundColor: C.golden,
                borderRadius: 3,
              }}
            />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.thumb,
              {
                left: frac * width - 12,
                backgroundColor: C.golden,
                borderColor: t.cardSolid,
              },
            ]}
          />
        </View>
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingLeft: compact ? 46 : 56,
          marginTop: compact ? -6 : 0,
        }}>
        {[day.from, mid, day.to].map((x) => (
          <T key={x} muted style={{ fontSize: compact ? 10 : 11 }}>
            {formatTime(x, tz)}
          </T>
        ))}
      </View>
    </View>
  );
}

/** Small graph of the sun's height across the slider's range, with the chosen time marked. */
export function HeightGraph({ day, time, tz, compact }: { day: SunDay; time: number; tz: string; compact?: boolean }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const h = compact ? 56 : 90;
  const base = compact ? 52 : 80;
  const top = Math.max(1, day.apex.altitude);
  const x = (tm: number) => ((tm - day.from) / (day.to - day.from)) * w;
  const y = (alt: number) => base - (Math.max(alt, 0) / top) * (compact ? 40 : 64);
  const d = day.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.time).toFixed(1)} ${y(p.altitude).toFixed(1)}`).join(' ');
  const here = day.points.reduce((a, b) => (Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a));
  const ink = t.dark ? '#eef0f2' : '#1c2430';
  return (
    <View style={{ gap: compact ? 2 : 6 }}>
      <T w="semibold" style={{ fontSize: compact ? 11 : 13 }}>
        {compact ? 'Sun height' : 'Sun height through the day'}
      </T>
      {compact && (
        <T muted style={{ fontSize: 10 }}>
          {`Highest ${Math.round(day.apex.altitude)}° at ${formatTime(day.apex.time, tz)}`}
        </T>
      )}
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h }}>
        {w > 0 && (
          <Svg width={w} height={h} accessibilityLabel="Graph of the sun's height through the day">
            <Line x1={0} y1={base} x2={w} y2={base} stroke={ink} strokeOpacity={0.25} />
            <Path d={d} fill="none" stroke={C.golden} strokeWidth={2.5} />
            <Line x1={x(time)} y1={0} x2={x(time)} y2={base} stroke={ink} strokeWidth={1.5} />
            <Circle cx={x(time)} cy={y(here.altitude)} r={compact ? 4 : 5} fill={SUN_COLOURS.arc} stroke={ink} strokeWidth={1.5} />
            {!compact && (
              <SvgText x={2} y={12} fontSize={11} fontFamily={FONT.regular} fill={t.muted}>
                {`Highest ${Math.round(day.apex.altitude)}° at ${formatTime(day.apex.time, tz)}`}
              </SvgText>
            )}
          </Svg>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Phone: centred under the map (Neil, 2026-12-10); browser: right-aligned.
  credit: { fontSize: 11, textAlign: WEB_LAYOUT ? 'right' : 'center', paddingHorizontal: 14, paddingVertical: 6, borderTopWidth: 1 },
  zoom: { position: 'absolute', right: 8, bottom: 8, gap: 6 },
  overlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  zoomButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  key: { paddingHorizontal: 14, paddingVertical: KEY_ONE_LINE ? 7 : 10, gap: 6 },
  keyRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  keyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playSmall: { width: 36, height: 36, borderRadius: 18 },
  track: { flex: 1, height: 44, justifyContent: 'center' },
  rail: { height: 6, borderRadius: 3, overflow: 'hidden' },
  thumb: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    top: 10,
  },
});
