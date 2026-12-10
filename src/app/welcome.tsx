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
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { Place } from '@/lib/geocode';
import { usePlaceSearch } from '@/ui/place-search';
import { markWelcomeSeen } from '@/lib/welcome';
import { GlowBackdrop } from '@/ui/glow';
import { WEB_LAYOUT } from '@/ui/platform';
import { glass, useTheme } from '@/ui/theme';
import { CalendarIcon, CameraIcon, CloudIcon, DroneIcon, SearchIcon, SunIcon } from '@/ui/icons';
import { FONT, T } from '@/ui/text';
import { Wordmark, WORDMARK_HEADING_FONT } from '@/ui/wordmark';

/**
 * Welcome page, shown each time the app opens (Kosen mock-up v3, approved 2026-12-10): it opens on
 * black, the KOSEN name fades in mid-screen, the macron drops onto the O, then who it's for, the
 * glow (warm by day, cool at night) and "Let's get started". Scrolling lifts the name to the top,
 * shows the six features as a plain white list, then the location search. No orange boxes, so it
 * works in both themes.
 */
const INK = '#ffffff';
const SOFT = 'rgba(255,255,255,0.88)';
const ICON = INK;
const LINE = 'rgba(255,255,255,0.14)';
const BLACK = '#121113';

export default function WelcomeScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 700;
  const [q, setQ] = useState('');
  const { results, busy, error } = usePlaceSearch(q);
  const searching = q.trim().length >= 2;

  const scroller = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const [viewH, setViewH] = useState(height);

  // Sizes: the name mid-screen, then at the top once scrolled.
  const size = wide ? 112 : 64;
  const topScale = 0.6;
  const nameTop = Math.round(viewH * 0.42 - size / 2);
  const nameTopScrolled = insets.top + (WEB_LAYOUT ? 28 : 20);
  const lift = viewH * 0.75;

  // The opening (Neil, 2026-12-10): black, the name fades in letter by letter, the macron drops and
  // the O shrinks under it, then the line about who it's for. As that appears the glow comes up and
  // "Let's get started" shows at the bottom.
  const letters = useRef([0, 1, 2, 3, 4].map(() => new Animated.Value(0))).current;
  const macron = useRef(new Animated.Value(0)).current;
  const oShrink = useRef(new Animated.Value(0)).current;
  const tagIn = useRef(new Animated.Value(0)).current;
  const glowIn = useRef(new Animated.Value(0)).current;
  const goIn = useRef(new Animated.Value(0)).current;
  const scrollY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let run: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    const all = [...letters, macron, oShrink, tagIn, glowIn, goIn];
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (cancelled) return;
        if (still) {
          all.forEach((v) => v.setValue(1));
          return;
        }
        const ease = Easing.bezier(0.2, 0.7, 0.2, 1);
        const fade = (v: Animated.Value, ms: number, delay: number, easing = ease) =>
          Animated.timing(v, { toValue: 1, duration: ms, delay, easing, useNativeDriver: false });
        run = Animated.parallel([
          ...letters.map((v, i) => fade(v, 550, 300 + i * 120)),
          fade(macron, 1000, 1200, Easing.bezier(0.55, 0, 0.2, 1)),
          fade(oShrink, 550, 1650, Easing.bezier(0.5, 0, 0.2, 1)),
          fade(tagIn, 900, 2250, Easing.out(Easing.quad)),
          fade(glowIn, 2400, 2250, Easing.inOut(Easing.quad)),
          fade(goIn, 900, 2600, Easing.out(Easing.quad)),
        ]);
        run.start();
      });
    return () => {
      cancelled = true;
      run?.stop();
    };
  }, [letters, macron, oShrink, tagIn, glowIn, goIn]);

  const getStarted = () => {
    scroller.current?.scrollTo({ y: viewH, animated: true });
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

  // Scrolling lifts the name to the top (still centred) and fades the opening words as it meets them.
  const nameY = scrollY.interpolate({ inputRange: [0, lift], outputRange: [nameTop, nameTopScrolled], extrapolate: 'clamp' });
  const nameScale = scrollY.interpolate({ inputRange: [0, lift], outputRange: [1, topScale], extrapolate: 'clamp' });
  const fadeOut = (end: number) => scrollY.interpolate({ inputRange: [0, end], outputRange: [1, 0], extrapolate: 'clamp' });
  const reveal = (from: number, to: number) =>
    scrollY.interpolate({ inputRange: [viewH * from, viewH * to], outputRange: [0, 1], extrapolate: 'clamp' });
  const rise = (from: number, to: number) =>
    scrollY.interpolate({ inputRange: [viewH * from, viewH * to], outputRange: [16, 0], extrapolate: 'clamp' });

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

  const scrolledNameBottom = nameTopScrolled + size * topScale;
  const column = { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 24 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: BLACK }}>
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: glowIn }]} pointerEvents="none">
        <Backdrop width={width} height={height} />
      </Animated.View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          onLayout={(e) => setViewH(e.nativeEvent.layout.height)}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}>
          {/* 1: the opening. The name itself floats above the scroll, so it can glide to the top. */}
          <View style={{ height: viewH }}>
            <Animated.View
              style={[
                { position: 'absolute', left: 24, right: 24, top: nameTop + size + (wide ? 36 : 28), alignItems: 'center' },
                { opacity: Animated.multiply(tagIn, fadeOut(viewH * 0.16)) },
                { transform: [{ translateY: tagIn.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
              ]}>
              <T style={[styles.tagline, wide && { fontSize: 22, lineHeight: 34 }]}>
                {'A weather app.\nBuilt for photographers,\nby a photographer.'}
              </T>
            </Animated.View>
            <Animated.View
              style={[
                { position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 32, alignItems: 'center' },
                { opacity: Animated.multiply(goIn, fadeOut(viewH * 0.3)) },
              ]}>
              <Pressable
                onPress={getStarted}
                accessibilityRole="button"
                style={({ pressed }) => [styles.start, pressed && { opacity: 0.7 }]}>
                <T style={{ fontSize: 17, color: INK, fontFamily: FONT.medium }}>Let&apos;s get started</T>
                <Bob>
                  <DownArrow />
                </Bob>
              </Pressable>
            </Animated.View>
          </View>
          {/* 2: what it does, then the search at the bottom. */}
          <View style={[column, { minHeight: viewH, paddingTop: scrolledNameBottom + 36, paddingBottom: insets.bottom + 32 }]}>
            <View style={{ alignSelf: 'center' }} accessibilityLabel="Key features">
              {FEATURES.map((f, i) => (
                <Animated.View
                  key={f.label}
                  style={[styles.item, { opacity: reveal(0.45 + i * 0.05, 0.75 + i * 0.05), transform: [{ translateY: rise(0.45 + i * 0.05, 0.75 + i * 0.05) }] }]}>
                  <View style={{ width: 30, alignItems: 'center' }}>{f.icon}</View>
                  <T style={styles.itemText}>{f.label}</T>
                </Animated.View>
              ))}
            </View>
            <View style={{ flex: 1, minHeight: 40 }} />
            <Animated.View style={[styles.searchBox, { opacity: reveal(0.7, 1), transform: [{ translateY: rise(0.7, 1) }] }]}>
              <T style={[styles.enter, wide && { fontSize: 36, lineHeight: 44 }]} accessibilityRole="header">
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
                  placeholderTextColor="rgba(255,255,255,0.6)"
                  accessibilityLabel="Shoot location"
                  style={styles.input}
                />
              </View>
              {results_}
              <Pressable
                onPress={useMyLocation}
                accessibilityRole="button"
                style={({ pressed }) => [glass(t, styles.button), pressed && { opacity: 0.8 }]}>
                <NavigateIcon />
                <T style={{ fontSize: 16, color: INK, fontFamily: FONT.medium }}>Use my current location</T>
              </Pressable>
            </Animated.View>
          </View>
        </Animated.ScrollView>
      </KeyboardAvoidingView>
      {/* The name, above everything; it never takes touches. */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          alignItems: 'center',
          transform: [{ translateY: nameY }, { translateY: -size / 2 }, { scale: nameScale }, { translateY: size / 2 }],
        }}>
        <Wordmark size={size} letters={letters} macron={macron} oShrink={oShrink} />
      </Animated.View>
    </View>
  );
}

/** The arrow under "Let's get started" bobs gently once the opening has played. */
function Bob({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (still || cancelled) return;
        const ease = Easing.inOut(Easing.sin);
        loop = Animated.loop(
          Animated.sequence([
            Animated.timing(v, { toValue: 1, duration: 800, easing: ease, useNativeDriver: Platform.OS !== 'web' }),
            Animated.timing(v, { toValue: 0, duration: 800, easing: ease, useNativeDriver: Platform.OS !== 'web' }),
          ]),
        );
        setTimeout(() => !cancelled && loop?.start(), 3500);
      });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [v]);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 5] }) }] }}>{children}</Animated.View>;
}

function DownArrow() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M12 5v14M6 13l6 6 6-6" />
    </Svg>
  );
}

/**
 * A warm glow, not a sun (Neil, 2026-12-10): the shared glow (cool at night) with one extra soft
 * bloom that drifts slowly across and breathes, and a rose light drifting the other way. Everything
 * stays still for people who have asked their phone or computer to reduce motion.
 */
function Backdrop({ width, height }: { width: number; height: number }) {
  const t = useTheme();
  const cool = t.glow === 'cool';
  const r = Math.max(width, height) * 0.55;
  const r2 = Math.max(width, height) * 0.4;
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
        loops = [swing(drift, 11_000), swing(pulse, 4_000), swing(drift2, 14_000)];
        loops.forEach((l) => l.start());
      });
    return () => {
      cancelled = true;
      loops.forEach((l) => l.stop());
    };
  }, [drift, pulse, drift2]);

  const x = drift.interpolate({ inputRange: [0, 1], outputRange: [width * 0.25 - r, width * 0.8 - r] });
  const y = drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [height * 0.5 - r, height * 0.4 - r, height * 0.5 - r] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const x2 = drift2.interpolate({ inputRange: [0, 1], outputRange: [width * 0.85 - r2, width * 0.1 - r2] });
  const y2 = drift2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [height * 0.7 - r2, height * 0.62 - r2, height * 0.7 - r2] });
  const opacity2 = drift2.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 0.85, 0.4] });
  const bloom = cool ? '#5d88f0' : '#ffb46a';
  const rose = cool ? '#6a5cc8' : '#e27a66';

  const soft = (id: string, colour: string, size: number, peak: number) => (
    <Svg width={size * 2} height={size * 2}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={colour} stopOpacity={peak} />
          <Stop offset="0.5" stopColor={colour} stopOpacity={peak * 0.4} />
          <Stop offset="1" stopColor={colour} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={size * 2} height={size * 2} fill={`url(#${id})`} />
    </Svg>
  );

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GlowBackdrop width={width} height={height} tone={t.glow} id="welcome" />
      <Animated.View
        style={{ position: 'absolute', left: 0, top: 0, opacity: opacity2, transform: [{ translateX: x2 }, { translateY: y2 }] }}>
        {soft('rose', rose, r2, 0.35)}
      </Animated.View>
      <Animated.View
        style={{ position: 'absolute', left: 0, top: 0, opacity, transform: [{ translateX: x }, { translateY: y }, { scale }] }}>
        {soft('bloom', bloom, r, 0.45)}
      </Animated.View>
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
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={1.6} strokeLinejoin="round">
      <Path d="M3 11l18-8-8 18-2-8z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tagline: { fontSize: 18, lineHeight: 28, color: SOFT, textAlign: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 46 },
  itemText: { fontSize: 17, lineHeight: 22, color: INK, fontFamily: FONT.regular },
  start: { minHeight: 56, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', gap: 6 },
  enter: { fontFamily: WORDMARK_HEADING_FONT, fontSize: 28, lineHeight: 36, letterSpacing: 1, color: INK, textAlign: 'center', marginBottom: 4 },
  results: { borderTopWidth: 1, marginTop: 4 },
  result: { paddingVertical: 12, minHeight: 48, borderBottomWidth: 1, gap: 2, justifyContent: 'center' },
  message: { fontSize: 14, color: SOFT, paddingVertical: 12 },
  searchBox: { gap: 12 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.55)',
  },
  input: { flex: 1, fontSize: 17, fontFamily: FONT.regular, color: INK, paddingVertical: 12, outlineStyle: 'none' } as object,
  button: {
    marginTop: 14,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 10,
  },
});
