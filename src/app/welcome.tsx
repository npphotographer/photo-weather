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
import { SearchIcon } from '@/ui/icons';
import { FONT, T } from '@/ui/text';
import { Wordmark, WORDMARK_INSET, wordmarkWidth } from '@/ui/wordmark';

/**
 * Welcome page, shown each time the app opens (Kosen mock-up v3, 2026-12-10, with Neil's changes of
 * 2026-12-11): it opens on black, the KOSEN name fades in mid-screen, the macron drops onto the O,
 * then the line about who it's for (left-aligned, Outfit ExtraLight), the glow (warm by day, cool
 * at night) and "Let's get started". Scrolling leaves the name in place, slides that line up and
 * away, and brings in the location search below the name, all left-aligned under its K.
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

  // The name sits mid-screen and stays there (Neil, 2026-12-11). The words below it line up with
  // the stem of its K, and run on towards the right edge.
  const size = wide ? 112 : 64;
  const nameTop = Math.round(viewH * 0.42 - size / 2);
  const textLeft = Math.round((width - wordmarkWidth(size)) / 2 + WORDMARK_INSET * size);
  const textWidth = Math.min(width - textLeft - 24, Math.max(wordmarkWidth(size) - 2 * WORDMARK_INSET * size, 420));
  const textColumn = { marginLeft: textLeft, width: textWidth } as const;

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

  // Scrolling leaves the name where it is; the line under it slides up and fades out (Neil, 2026-12-11).
  const tagLift = scrollY.interpolate({ inputRange: [0, viewH * 0.25], outputRange: [0, -28], extrapolate: 'clamp' });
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
          {/* 1: the opening. The name and the line under it float above the scroll. */}
          <View style={{ height: viewH }}>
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
          {/* 2: the search, just below the name. */}
          <View style={{ minHeight: viewH, paddingTop: nameTop + size + (wide ? 56 : 44), paddingBottom: insets.bottom + 32 }}>
            <Animated.View style={[styles.searchBox, textColumn, { opacity: reveal(0.5, 0.95), transform: [{ translateY: rise(0.5, 0.95) }] }]}>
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
      {/* The name and the line under it, above everything; they never take touches. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: nameTop, alignItems: 'center' }}>
        <Wordmark size={size} letters={letters} macron={macron} oShrink={oShrink} />
      </View>
      <Animated.View
        pointerEvents="none"
        style={[
          textColumn,
          { position: 'absolute', left: 0, top: nameTop + size + (wide ? 36 : 28) },
          { opacity: Animated.multiply(tagIn, fadeOut(viewH * 0.22)) },
          {
            transform: [
              { translateY: Animated.add(tagIn.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }), tagLift) },
            ],
          },
        ]}>
        <T style={[styles.tagline, wide && { fontSize: 22, lineHeight: 34 }]}>
          {'A weather app.\nBuilt for photographers,\nby a photographer.'}
        </T>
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

function NavigateIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={1.6} strokeLinejoin="round">
      <Path d="M3 11l18-8-8 18-2-8z" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  tagline: { fontFamily: 'Outfit_200ExtraLight', fontSize: 19, lineHeight: 28, color: SOFT },
  start: { minHeight: 56, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center', gap: 6 },
  enter: { fontSize: 32, lineHeight: 40, color: INK, marginBottom: 4 },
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
    justifyContent: 'flex-start',
    paddingHorizontal: 20,
    gap: 10,
  },
});
