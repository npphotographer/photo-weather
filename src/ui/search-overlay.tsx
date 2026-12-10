import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { Place } from '@/lib/geocode';
import { markWelcomeSeen } from '@/lib/welcome';

import { SearchIcon } from './icons';
import { Overlay } from './overlay';
import { usePlaceSearch } from './place-search';
import { FONT, T } from './text';
import { useTheme } from './theme';

const INK = '#ffffff';
const SOFT = 'rgba(255,255,255,0.85)';
const LINE = 'rgba(255,236,214,0.22)';
const ORANGE = '#e8873a';

/**
 * "Search new location" above the place name on a forecast (Neil, 2026-12-10, phone and browser):
 * opens a search overlay like the menu, instead of going back to the welcome page.
 */
export function SearchNewLocation() {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        hitSlop={12}
        style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
        <SearchIcon size={16} color={t.onBg} />
        <T style={{ fontSize: 14, color: t.onBg }}>Search new location</T>
      </Pressable>
      {open && <SearchOverlay onClose={() => setOpen(false)} />}
    </>
  );
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
  return (
    <Overlay title="Search" onClose={onClose} dismissOnBackdrop={false}>
      {(close) => <SearchBody close={close} />}
    </Overlay>
  );
}

function SearchBody({ close }: { close: (then?: () => void) => void }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const [q, setQ] = useState('');
  const { results, busy, error } = usePlaceSearch(q);
  const searching = q.trim().length >= 2;
  const input = useRef<TextInputInstance>(null);

  useEffect(() => {
    const id = setTimeout(() => input.current?.focus(), 300);
    return () => clearTimeout(id);
  }, []);

  const onPlace = path.startsWith('/spot') || path.startsWith('/place/');

  const openPlace = (p: Place) =>
    close(() => {
      markWelcomeSeen();
      const to = { pathname: '/spot' as const, params: { name: p.name, lat: p.latitude, lon: p.longitude } };
      if (onPlace) router.replace(to);
      else router.push(to);
    });

  const useMyLocation = () =>
    close(() => {
      markWelcomeSeen();
      if (onPlace && router.canGoBack()) router.back();
      router.navigate('/');
    });

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={StyleSheet.absoluteFill}
      contentContainerStyle={[styles.body, { paddingTop: insets.top + (wide ? 140 : 100), paddingBottom: insets.bottom + 32 }]}>
      <T style={[styles.title, wide && { fontSize: 40, lineHeight: 48 }]} accessibilityRole="header">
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
      <Pressable onPress={useMyLocation} accessibilityRole="button" style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#1a0f08" strokeWidth={2}>
          <Path d="M3 11l18-8-8 18-2-8z" />
        </Svg>
        <T w="semibold" style={{ fontSize: 16, color: '#1a0f08' }}>
          Or use my current location
        </T>
      </Pressable>
      {searching && (
        <View style={styles.results}>
          {busy && results.length === 0 && <ActivityIndicator color={INK} style={{ padding: 16 }} />}
          {results.map((r) => (
            <Pressable
              key={`${r.name}|${r.latitude}|${r.longitude}`}
              onPress={() => openPlace(r)}
              accessibilityRole="button"
              accessibilityLabel={`Forecast for ${r.name}, ${r.detail}`}
              style={({ pressed }) => [styles.result, pressed && { opacity: 0.7 }]}>
              <T w="semibold" style={{ fontSize: 16, color: INK }}>
                {r.name}
              </T>
              {!!r.detail && <T style={{ fontSize: 13, color: SOFT }}>{r.detail}</T>}
            </Pressable>
          ))}
          {!busy && !error && results.length === 0 && <T style={styles.message}>No places found. Try another spelling or a postcode.</T>}
          {error && <T style={styles.message}>{error}</T>}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: 24 },
  body: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 24, gap: 12 },
  title: { fontSize: 32, lineHeight: 40, color: INK, marginBottom: 8 },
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
    paddingHorizontal: 20,
    gap: 10,
  },
  results: { borderTopWidth: 1, borderTopColor: LINE, marginTop: 4 },
  result: { paddingVertical: 12, minHeight: 48, borderBottomWidth: 1, borderBottomColor: LINE, gap: 2, justifyContent: 'center' },
  message: { fontSize: 14, color: SOFT, paddingVertical: 12 },
});
