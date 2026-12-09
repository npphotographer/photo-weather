import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { searchPlaces, type Place } from '@/lib/geocode';

import { MapIcon, SearchIcon } from './icons';
import { FONT, T } from './text';
import { useTheme } from './theme';

/** The panel under "Add a location": search as you type (places and UK postcodes), or search by map. */
export function AddPlacePanel({ onPick }: { onPick: (p: Place) => void }) {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
    if (q.trim().length < 2) {
      setResults([]);
      setBusy(false);
      setError(null);
      return;
    }
    setBusy(true);
    timer.current = setTimeout(() => {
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
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  const empty = !busy && !error && q.trim().length >= 2 && results.length === 0;

  return (
    <View style={[styles.panel, { backgroundColor: t.dark ? 'rgba(0,0,0,0.38)' : 'rgba(255,255,255,0.75)' }]}>
      <T muted w="semibold" style={{ fontSize: 12 }} nativeID="place-search-label">
        Search for a place
      </T>
      <View style={[styles.field, { backgroundColor: t.dark ? 'rgba(0,0,0,0.3)' : '#ffffff', borderColor: t.dark ? t.border : 'rgba(0,0,0,0.15)' }]}>
        <SearchIcon size={18} color={t.muted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          autoFocus
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          placeholder="Town, village, landmark or postcode"
          placeholderTextColor={t.muted}
          accessibilityLabel="Search for a place"
          aria-labelledby="place-search-label"
          style={[styles.input, { color: t.text }]}
        />
        {busy && <ActivityIndicator size="small" color={t.muted} />}
      </View>
      {results.length > 0 && (
        <View>
          {results.map((r) => (
            <Pressable
              key={`${r.name}|${r.latitude}|${r.longitude}`}
              onPress={() => onPick(r)}
              accessibilityRole="button"
              accessibilityLabel={`Add ${r.name}, ${r.detail}`}
              style={[styles.result, { borderBottomColor: t.border }]}>
              <T w="semibold" style={{ fontSize: 14 }}>
                {r.name}
              </T>
              {!!r.detail && (
                <T muted style={{ fontSize: 12 }}>
                  {r.detail}
                </T>
              )}
            </Pressable>
          ))}
        </View>
      )}
      {empty && (
        <T muted style={{ fontSize: 13 }}>
          No places found. Try another spelling, a postcode, or search by map.
        </T>
      )}
      {error && <T style={{ fontSize: 13 }}>{error}</T>}
      <Pressable
        onPress={() => router.push('/pick-on-map')}
        accessibilityRole="button"
        style={[styles.mapButton, { backgroundColor: t.dark ? t.accent : '#1c2430' }]}>
        <MapIcon size={18} color="#ffffff" />
        <T w="semibold" style={{ fontSize: 14, color: '#ffffff' }}>
          Search by map
        </T>
      </Pressable>
      <T muted style={{ fontSize: 11 }}>
        Pinch and zoom to find remote sites, then drop a pin.
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: 14, padding: 14, gap: 10 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  input: { flex: 1, fontSize: 15, fontFamily: FONT.regular, paddingVertical: 10, outlineStyle: 'none' } as object,
  result: { paddingVertical: 10, paddingHorizontal: 4, minHeight: 44, borderBottomWidth: 1, gap: 2, justifyContent: 'center' },
  mapButton: { minHeight: 44, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
