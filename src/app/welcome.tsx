import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { searchPlaces, type Place } from '@/lib/geocode';
import { markWelcomeSeen } from '@/lib/welcome';
import { WEB_LAYOUT } from '@/ui/platform';
import { CalendarIcon, CameraIcon, CloudIcon, DroneIcon, SearchIcon, SunIcon } from '@/ui/icons';
import { FONT, T, TITLE_FONT } from '@/ui/text';

/**
 * Welcome page, shown each time the app opens (approved mock-up "Welcome page", 2026-12-09):
 * the name, who it's for, six key features, then search or "Use my location" into the Forecast.
 * It keeps its own warm look in both day and night themes.
 */
const INK = '#ffffff';
const SOFT = 'rgba(255,255,255,0.88)';
const ICON = '#ffd9b0';
const LINE = 'rgba(255,236,214,0.22)';
const ORANGE = '#e8873a';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 700;
  // Browser, landscape window (Neil, 2026-12-09): name, tagline and search on the left, the
  // feature highlights on the right.
  const landscape = WEB_LAYOUT && width >= 960 && width > height;
  const [q, setQ] = useState('');
  const { results, busy, error } = usePlaceSearch(q);
  const searching = q.trim().length >= 2;

  const useMyLocation = () => {
    markWelcomeSeen();
    router.replace('/');
  };
  const openPlace = (p: Place) => {
    markWelcomeSeen();
    router.replace('/');
    router.push({ pathname: '/spot', params: { name: p.name, lat: p.latitude, lon: p.longitude } });
  };

  const title = (
    <>
      <T style={[styles.name, wide && styles.nameWide]} accessibilityRole="header">
        Lumia
      </T>
      <T style={[styles.tagline, wide && { fontSize: 22, lineHeight: 30, maxWidth: 520 }]}>
        A weather app built for photographers, by photographers.
      </T>
    </>
  );

  const results_ = searching && (
    <View style={[styles.results, { borderColor: LINE }]}>
      {busy && results.length === 0 && <ActivityIndicator color={INK} style={{ padding: 16 }} />}
      {results.map((r) => (
        <Pressable
          key={`${r.name}|${r.latitude}|${r.longitude}`}
          onPress={() => openPlace(r)}
          accessibilityRole="button"
          accessibilityLabel={`Forecast for ${r.name}, ${r.detail}`}
          style={({ pressed }) => [styles.result, { borderBottomColor: LINE }, pressed && { opacity: 0.7 }]}>
          <T w="semibold" style={{ fontSize: 15, color: INK }}>
            {r.name}
          </T>
          {!!r.detail && <T style={{ fontSize: 12, color: SOFT }}>{r.detail}</T>}
        </Pressable>
      ))}
      {!busy && !error && results.length === 0 && <T style={styles.message}>No places found. Try another spelling or a postcode.</T>}
      {error && <T style={styles.message}>{error}</T>}
    </View>
  );

  // Neil (2026-12-09): a "get started" line, the search, then "Or use my current location".
  const start = (
    <View style={styles.searchBox}>
      <T w="semibold" style={styles.getStarted}>
        Get started by entering the shoot location
      </T>
      <View style={styles.field}>
        <SearchIcon size={20} color={SOFT} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          placeholder="Town, postcode or place"
          placeholderTextColor="rgba(255,255,255,0.7)"
          accessibilityLabel="Shoot location"
          style={styles.input}
        />
      </View>
      <Pressable
        onPress={useMyLocation}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
        <NavigateIcon />
        <T w="semibold" style={{ fontSize: 16, color: '#1a0f08' }}>
          Or use my current location
        </T>
      </Pressable>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1410' }}>
      <StatusBar style="light" />
      <Backdrop width={width} height={height} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.page,
            landscape && styles.pageLandscape,
            { minHeight: height, paddingTop: insets.top + (wide ? 72 : 48), paddingBottom: insets.bottom + 28 },
          ]}>
          {landscape ? (
            <View style={styles.columns}>
              <View style={styles.left}>
                {title}
                <View style={{ flex: 1, minHeight: 40 }} />
                {start}
                {results_}
              </View>
              <View style={styles.right}>
                <Features align="right" />
              </View>
            </View>
          ) : (
            <>
              {title}
              <View style={{ flex: 1, minHeight: 32 }} />
              {!searching && <Features />}
              {results_}
              <View style={{ height: 24 }} />
              {start}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * Slate-to-warm sky with a low sun glow (Neil: B's colours with A's orange glow). The sun pulses
 * gently and drifts slowly across the page (Neil, 2026-12-09); it stays still for people who have
 * asked their phone or computer to reduce motion.
 */
function Backdrop({ width, height }: { width: number; height: number }) {
  const r = Math.max(width, height) * 0.45;
  const drift = useRef(new Animated.Value(0.5)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still || cancelled) return;
        const native = Platform.OS !== 'web';
        const ease = Easing.inOut(Easing.sin);
        loops = [
          Animated.loop(
            Animated.sequence([
              Animated.timing(drift, { toValue: 1, duration: 30_000, easing: ease, useNativeDriver: native }),
              Animated.timing(drift, { toValue: 0, duration: 60_000, easing: ease, useNativeDriver: native }),
              Animated.timing(drift, { toValue: 0.5, duration: 30_000, easing: ease, useNativeDriver: native }),
            ]),
          ),
          Animated.loop(
            Animated.sequence([
              Animated.timing(pulse, { toValue: 1, duration: 3500, easing: ease, useNativeDriver: native }),
              Animated.timing(pulse, { toValue: 0, duration: 3500, easing: ease, useNativeDriver: native }),
            ]),
          ),
        ];
        loops.forEach((l) => l.start());
      });
    return () => {
      cancelled = true;
      loops.forEach((l) => l.stop());
    };
  }, [drift, pulse]);

  // Across the page from left of centre to the right, rising a little in the middle of its path.
  const x = drift.interpolate({ inputRange: [0, 1], outputRange: [width * 0.22 - r, width * 0.85 - r] });
  const y = drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [height * 0.5 - r, height * 0.43 - r, height * 0.5 - r] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="sky" x1="0.2" y1="0" x2="0.8" y2="1">
            <Stop offset="0" stopColor="#46525e" />
            <Stop offset="0.42" stopColor="#8c817a" />
            <Stop offset="0.75" stopColor="#c7804a" />
            <Stop offset="1" stopColor="#e0893c" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#sky)" />
      </Svg>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: r * 2,
          height: r * 2,
          opacity,
          transform: [{ translateX: x }, { translateY: y }, { scale }],
        }}>
        <Svg width={r * 2} height={r * 2}>
          <Defs>
            <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#fff0c8" stopOpacity={1} />
              <Stop offset="0.12" stopColor="#ffc77a" stopOpacity={0.9} />
              <Stop offset="0.4" stopColor="#f39a45" stopOpacity={0.5} />
              <Stop offset="1" stopColor="#f39a45" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={r * 2} height={r * 2} fill="url(#sun)" />
        </Svg>
      </Animated.View>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
            <Stop offset="0.3" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.5" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.75" stopColor="#140904" stopOpacity={0.72} />
            <Stop offset="1" stopColor="#140904" stopOpacity={0.9} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#shade)" />
      </Svg>
    </View>
  );
}

const FEATURES: { icon: ReactNode; label: string }[] = [
  { icon: <CameraIcon size={26} color={ICON} />, label: 'Forecasts in photo terms' },
  { icon: <TrafficLight />, label: 'Traffic-light day scores' },
  { icon: <SunIcon size={26} color={ICON} />, label: 'Sun path tracker' },
  { icon: <CloudIcon size={26} color={ICON} />, label: 'Cloud cover map' },
  { icon: <CalendarIcon size={26} color={ICON} />, label: 'Alerts for booked shoots' },
  { icon: <DroneIcon size={26} color={ICON} />, label: 'Drone flying advice' },
];

function Features({ align }: { align?: 'right' }) {
  const right = align === 'right';
  return (
    <View style={[styles.grid, right && styles.gridRight]} accessibilityLabel="Key features">
      {FEATURES.map((f) => (
        <View key={f.label} style={[styles.cell, right && styles.cellRight, { borderTopColor: LINE }]}>
          {f.icon}
          <T style={{ fontSize: right ? 15 : 13, lineHeight: right ? 20 : 17, color: SOFT, textAlign: right ? 'right' : 'left' }}>
            {f.label}
          </T>
        </View>
      ))}
    </View>
  );
}

function TrafficLight() {
  return (
    <View style={{ height: 26, flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      {['#e0483f', '#f0b429', '#2fae5f'].map((c) => (
        <View key={c} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
      ))}
    </View>
  );
}

function NavigateIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#1a0f08" strokeWidth={2}>
      <Path d="M3 11l18-8-8 18-2-8z" />
    </Svg>
  );
}

/** Search as you type (same sources as Add a place). */
function usePlaceSearch(q: string) {
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    ctrl.current?.abort();
    if (q.trim().length < 2) {
      setResults([]);
      setBusy(false);
      setError(null);
      return;
    }
    setBusy(true);
    const timer = setTimeout(() => {
      const c = new AbortController();
      ctrl.current = c;
      searchPlaces(q, c.signal)
        .then((r) => {
          if (c.signal.aborted) return;
          setResults(r);
          setError(null);
          setBusy(false);
        })
        .catch(() => {
          if (c.signal.aborted) return;
          setResults([]);
          setError("Couldn't search just now. Check your connection and try again.");
          setBusy(false);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  return { results, busy, error };
}

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24 },
  pageLandscape: { maxWidth: 1240, paddingHorizontal: 56 },
  columns: { flex: 1, flexDirection: 'row', gap: 64 },
  left: { flex: 1, maxWidth: 560 },
  right: { width: 420, marginLeft: 'auto', justifyContent: 'flex-end' },
  gridRight: { columnGap: 24 },
  cellRight: { alignItems: 'flex-end', paddingVertical: 16 },
  getStarted: { fontSize: 16, lineHeight: 22, color: INK, marginBottom: 2 },
  name: { fontFamily: TITLE_FONT, fontSize: 100, lineHeight: 108, letterSpacing: -3, color: INK },
  nameWide: { fontSize: 140, lineHeight: 150, letterSpacing: -4 },
  tagline: { marginTop: 14, fontSize: 17, lineHeight: 25, color: SOFT, maxWidth: 320 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  cell: { width: '30%', flexGrow: 1, borderTopWidth: 1, paddingVertical: 12, gap: 8 },
  results: { borderTopWidth: 1, marginTop: 12 },
  result: { paddingVertical: 12, minHeight: 48, borderBottomWidth: 1, gap: 2, justifyContent: 'center' },
  message: { fontSize: 14, color: SOFT, paddingVertical: 12 },
  searchBox: { gap: 10 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,236,214,0.38)',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 16,
  },
  input: { flex: 1, fontSize: 16, fontFamily: FONT.regular, color: INK, paddingVertical: 12, outlineStyle: 'none' } as object,
  button: {
    height: 52,
    borderRadius: 26,
    backgroundColor: ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
});
