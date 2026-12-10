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
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { searchPlaces, type Place } from '@/lib/geocode';
import { markWelcomeSeen } from '@/lib/welcome';
import { WEB_LAYOUT } from '@/ui/platform';
import { CalendarIcon, CameraIcon, ChevronIcon, CloudIcon, DroneIcon, SearchIcon, SunIcon } from '@/ui/icons';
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
  // Browser, landscape window: name, tagline and the button on the left, the features on the right.
  const landscape = WEB_LAYOUT && width >= 960 && width > height;
  const [q, setQ] = useState('');
  const { results, busy, error } = usePlaceSearch(q);
  const searching = q.trim().length >= 2;

  // "Let's get started" scrolls the name and features away to reveal the search (Neil, 2026-12-10).
  const scroller = useRef<ScrollViewInstance>(null);
  const [viewH, setViewH] = useState(height);
  const [searchY, setSearchY] = useState(0);
  const input = useRef<TextInputInstance>(null);
  const getStarted = () => {
    scroller.current?.scrollTo({ y: searchY, animated: true });
    if (WEB_LAYOUT) setTimeout(() => input.current?.focus(), 650);
  };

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

  const startButton = (
    <Pressable
      onPress={getStarted}
      accessibilityRole="button"
      style={({ pressed }) => [styles.start, pressed && { opacity: 0.85 }]}>
      <T w="semibold" style={{ fontSize: 17, color: '#1a0f08' }}>
        Let&apos;s get started
      </T>
      <View style={{ transform: [{ rotate: '90deg' }] }}>
        <ChevronIcon size={18} color="#1a0f08" />
      </View>
    </Pressable>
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
          <T w="semibold" style={{ fontSize: 16, color: INK }}>
            {r.name}
          </T>
          {!!r.detail && <T style={{ fontSize: 13, color: SOFT }}>{r.detail}</T>}
        </Pressable>
      ))}
      {!busy && !error && results.length === 0 && <T style={styles.message}>No places found. Try another spelling or a postcode.</T>}
      {error && <T style={styles.message}>{error}</T>}
    </View>
  );

  // The search: a heading, the search bar, then "Or use my current location" (both left-aligned).
  const search = (
    <View style={styles.searchBox}>
      <T style={[styles.enter, wide && { fontSize: 40, lineHeight: 48 }]} accessibilityRole="header">
        Enter shoot location
      </T>
      <View style={styles.field}>
        <SearchIcon size={20} color={SOFT} />
        <TextInput
          ref={input}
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
      {results_}
    </View>
  );

  const pad = { paddingTop: insets.top + (wide ? 72 : 48), paddingBottom: insets.bottom + 28 };

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1410' }}>
      <StatusBar style="light" />
      <Backdrop width={width} height={height} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => setViewH(e.nativeEvent.layout.height)}
          showsVerticalScrollIndicator={false}>
          {/* 1: the name, who it's for, the features and "Let's get started". */}
          <View style={[styles.page, landscape && styles.pageLandscape, pad, { minHeight: viewH }]}>
            {landscape ? (
              <View style={styles.columns}>
                <View style={styles.left}>
                  {title}
                  <View style={{ height: 48 }} />
                  {startButton}
                </View>
                <View style={styles.right}>
                  <Features />
                </View>
              </View>
            ) : (
              <>
                {title}
                <View style={{ flex: 1, minHeight: 32 }} />
                <Features />
                <View style={{ height: 28 }} />
                {startButton}
              </>
            )}
          </View>
          {/* 2: the search, a whole screen of its own below. */}
          <View
            onLayout={(e) => setSearchY(e.nativeEvent.layout.y)}
            style={[styles.page, landscape && styles.pageLandscape, pad, { minHeight: viewH }]}>
            <View style={[landscape && { maxWidth: 560 }, { flex: 1, justifyContent: 'center', paddingBottom: wide ? 120 : 80 }]}>
              {search}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/**
 * Slate-to-warm sky with a low sun glow. Neil (2026-12-10) asked for the movement to be more
 * obvious: the sun now swings across the page every 20 seconds or so, rising as it goes, and
 * breathes in and out; a second, softer rose light drifts the other way. Everything stays still
 * for people who have asked their phone or computer to reduce motion.
 */
function Backdrop({ width, height }: { width: number; height: number }) {
  const r = Math.max(width, height) * 0.45;
  const r2 = Math.max(width, height) * 0.32;
  const drift = useRef(new Animated.Value(0.5)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const drift2 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still || cancelled) return;
        const native = Platform.OS !== 'web';
        const ease = Easing.inOut(Easing.sin);
        const swing = (v: Animated.Value, ms: number) =>
          Animated.loop(
            Animated.sequence([
              Animated.timing(v, { toValue: 1, duration: ms, easing: ease, useNativeDriver: native }),
              Animated.timing(v, { toValue: 0, duration: ms, easing: ease, useNativeDriver: native }),
            ]),
          );
        loops = [
          Animated.loop(
            Animated.sequence([
              Animated.timing(drift, { toValue: 1, duration: 5_000, easing: ease, useNativeDriver: native }),
              Animated.timing(drift, { toValue: 0, duration: 10_000, easing: ease, useNativeDriver: native }),
              Animated.timing(drift, { toValue: 0.5, duration: 5_000, easing: ease, useNativeDriver: native }),
            ]),
          ),
          swing(pulse, 2_400),
          swing(drift2, 13_000),
        ];
        loops.forEach((l) => l.start());
      });
    return () => {
      cancelled = true;
      loops.forEach((l) => l.stop());
    };
  }, [drift, pulse, drift2]);

  // Right across the page, rising well up in the middle of its path.
  const x = drift.interpolate({ inputRange: [0, 1], outputRange: [width * 0.05 - r, width * 0.95 - r] });
  const y = drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [height * 0.56 - r, height * 0.36 - r, height * 0.56 - r] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.14] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });
  const x2 = drift2.interpolate({ inputRange: [0, 1], outputRange: [width * 0.9 - r2, width * 0.1 - r2] });
  const y2 = drift2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [height * 0.2 - r2, height * 0.3 - r2, height * 0.2 - r2] });
  const opacity2 = drift2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 0.8, 0.35] });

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
          width: r2 * 2,
          height: r2 * 2,
          opacity: opacity2,
          transform: [{ translateX: x2 }, { translateY: y2 }],
        }}>
        <Svg width={r2 * 2} height={r2 * 2}>
          <Defs>
            <RadialGradient id="rose" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#ffb8a0" stopOpacity={0.75} />
              <Stop offset="0.45" stopColor="#e88a78" stopOpacity={0.3} />
              <Stop offset="1" stopColor="#e88a78" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={r2 * 2} height={r2 * 2} fill="url(#rose)" />
        </Svg>
      </Animated.View>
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
              <Stop offset="0.12" stopColor="#ffc77a" stopOpacity={0.92} />
              <Stop offset="0.4" stopColor="#f39a45" stopOpacity={0.55} />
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
            <Stop offset="0.75" stopColor="#140904" stopOpacity={0.6} />
            <Stop offset="1" stopColor="#140904" stopOpacity={0.85} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="url(#shade)" />
      </Svg>
    </View>
  );
}

/** Neil's wording and order (2026-12-10). */
const FEATURES: { icon: ReactNode; label: string }[] = [
  { icon: <CameraIcon size={24} color={ICON} />, label: 'Forecasts in photo terms' },
  { icon: <TrafficLight />, label: 'Traffic-light scoring' },
  { icon: <SunIcon size={24} color={ICON} />, label: 'Sun tracker' },
  { icon: <CloudIcon size={24} color={ICON} />, label: 'Cloud map' },
  { icon: <CalendarIcon size={24} color={ICON} />, label: 'Alerts for booked shoots' },
  { icon: <DroneIcon size={24} color={ICON} />, label: 'Drone flying guidance' },
];

/** A simple stacked list, left-aligned (Neil, 2026-12-10). */
function Features() {
  return (
    <View style={styles.list} accessibilityLabel="Key features">
      {FEATURES.map((f) => (
        <View key={f.label} style={styles.item}>
          <View style={{ width: 30, alignItems: 'center' }}>{f.icon}</View>
          <T style={styles.itemText}>{f.label}</T>
        </View>
      ))}
    </View>
  );
}

function TrafficLight() {
  return (
    <View style={{ height: 24, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {['#e0483f', '#f0b429', '#2fae5f'].map((c) => (
        <View key={c} style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: c }} />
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
  columns: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 64 },
  left: { flex: 1, maxWidth: 600 },
  right: { width: 380, marginLeft: 'auto' },
  name: { fontFamily: TITLE_FONT, fontSize: 100, lineHeight: 108, letterSpacing: -3, color: INK },
  nameWide: { fontSize: 140, lineHeight: 150, letterSpacing: -4 },
  tagline: { marginTop: 14, fontSize: 18, lineHeight: 26, color: SOFT, maxWidth: 320 },
  list: { gap: 2 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44, borderTopWidth: 1, borderTopColor: LINE },
  itemText: { fontSize: 18, lineHeight: 24, color: INK },
  start: {
    alignSelf: 'flex-start',
    height: 56,
    borderRadius: 28,
    paddingHorizontal: 28,
    backgroundColor: ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  enter: { fontSize: 32, lineHeight: 40, color: INK, marginBottom: 8 },
  results: { borderTopWidth: 1, marginTop: 4 },
  result: { paddingVertical: 12, minHeight: 48, borderBottomWidth: 1, gap: 2, justifyContent: 'center' },
  message: { fontSize: 14, color: SOFT, paddingVertical: 12 },
  searchBox: { gap: 12 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255,236,214,0.38)',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 20,
  },
  input: { flex: 1, fontSize: 17, fontFamily: FONT.regular, color: INK, paddingVertical: 12, outlineStyle: 'none' } as object,
  button: {
    height: 56,
    borderRadius: 28,
    backgroundColor: ORANGE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    gap: 10,
  },
});
