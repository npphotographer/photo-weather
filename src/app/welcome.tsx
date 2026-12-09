import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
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

  return (
    <View style={{ flex: 1, backgroundColor: '#1a1410' }}>
      <StatusBar style="light" />
      <Backdrop width={width} height={height} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.page,
            { minHeight: height, paddingTop: insets.top + (wide ? 72 : 48), paddingBottom: insets.bottom + 28 },
          ]}>
          <T style={[styles.name, wide && styles.nameWide]} accessibilityRole="header">
            Lumia
          </T>
          <T style={[styles.tagline, wide && { fontSize: 22, lineHeight: 30, maxWidth: 520 }]}>
            A weather app built for photographers, by photographers.
          </T>

          <View style={{ flex: 1, minHeight: 32 }} />

          {!searching && <Features />}
          {searching && (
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
              {!busy && !error && results.length === 0 && (
                <T style={styles.message}>No places found. Try another spelling or a postcode.</T>
              )}
              {error && <T style={styles.message}>{error}</T>}
            </View>
          )}

          <View style={{ height: 20 }} />
          <View style={styles.searchBox}>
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
                accessibilityLabel="Search for a place"
                style={styles.input}
              />
            </View>
            <Pressable
              onPress={useMyLocation}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
              <NavigateIcon />
              <T w="semibold" style={{ fontSize: 16, color: '#1a0f08' }}>
                Use my location
              </T>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Slate-to-warm sky with a low sun glow (Neil: B's colours with A's orange glow). */
function Backdrop({ width, height }: { width: number; height: number }) {
  const r = Math.max(width, height) * 0.45;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="sky" x1="0.2" y1="0" x2="0.8" y2="1">
          <Stop offset="0" stopColor="#46525e" />
          <Stop offset="0.42" stopColor="#8c817a" />
          <Stop offset="0.75" stopColor="#c7804a" />
          <Stop offset="1" stopColor="#e0893c" />
        </LinearGradient>
        <RadialGradient id="sun" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#fff0c8" stopOpacity={1} />
          <Stop offset="0.12" stopColor="#ffc77a" stopOpacity={0.9} />
          <Stop offset="0.4" stopColor="#f39a45" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#f39a45" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
          <Stop offset="0.3" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.5" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.75" stopColor="#140904" stopOpacity={0.72} />
          <Stop offset="1" stopColor="#140904" stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill="url(#sky)" />
      <Rect x={width * 0.75 - r} y={height * 0.47 - r} width={r * 2} height={r * 2} fill="url(#sun)" />
      <Rect width={width} height={height} fill="url(#shade)" />
    </Svg>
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

function Features() {
  return (
    <View style={styles.grid} accessibilityLabel="Key features">
      {FEATURES.map((f) => (
        <View key={f.label} style={[styles.cell, { borderTopColor: LINE }]}>
          {f.icon}
          <T style={{ fontSize: 13, lineHeight: 17, color: SOFT }}>{f.label}</T>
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
  name: { fontFamily: TITLE_FONT, fontSize: 100, lineHeight: 108, letterSpacing: -3, color: INK },
  nameWide: { fontSize: 140, lineHeight: 150, letterSpacing: -4 },
  tagline: { marginTop: 14, fontSize: 17, lineHeight: 25, color: SOFT, maxWidth: 320 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
  cell: { width: '30%', flexGrow: 1, borderTopWidth: 1, paddingVertical: 12, gap: 8 },
  results: { borderTopWidth: 1 },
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
