import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pinName } from '@/lib/here';
import { loadLocations, newId, saveLocations } from '@/lib/storage';
import type { SavedLocation } from '@/lib/types';
import { PinIcon } from '@/ui/icons';
import { PickMap } from '@/ui/map/pick-map';
import type { MapView } from '@/ui/map/styles';
import { FONT, T } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** Whole of Great Britain and Ireland, if we don't know where the user is. */
const UK: MapView = { latitude: 54.3, longitude: -3.2, zoom: 4.6 };

/** Search by map: move the map under the centre pin, name the spot, save it to My places. */
export default function PickOnMapScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [initial, setInitial] = useState<MapView | null>(null);
  const [centre, setCentre] = useState<{ latitude: number; longitude: number } | null>(null);
  const [name, setName] = useState('');
  const [looking, setLooking] = useState(false);
  const edited = useRef(false);
  const seq = useRef(0);

  // Start where the user last was (from the Forecast tab), else the whole UK.
  useEffect(() => {
    AsyncStorage.getItem('pw.here.v1').then((raw) => {
      try {
        const h = raw ? (JSON.parse(raw) as SavedLocation) : null;
        const start = h ? { latitude: h.latitude, longitude: h.longitude, zoom: 10 } : UK;
        setInitial(start);
        // Starting near the user: the pin can be saved straight away.
        if (h) onCenter(start.latitude, start.longitude);
      } catch {
        setInitial(UK);
      }
    });
  }, []);

  const onCenter = (latitude: number, longitude: number) => {
    setCentre({ latitude, longitude });
    if (edited.current) return;
    const n = ++seq.current;
    setLooking(true);
    pinName(latitude, longitude).then((nm) => {
      if (n !== seq.current || edited.current) return;
      setName(nm);
      setLooking(false);
    });
  };

  const save = async () => {
    if (!centre) return;
    const loc: SavedLocation = {
      id: newId(),
      name: name.trim() || `Pin ${centre.latitude.toFixed(3)}, ${centre.longitude.toFixed(3)}`,
      latitude: centre.latitude,
      longitude: centre.longitude,
      createdAt: Date.now(),
    };
    await saveLocations([...(await loadLocations()), loc]);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flex: 1 }}>
        {initial && <PickMap dark={t.dark} initial={initial} onCenter={onCenter} />}
        <View pointerEvents="none" style={styles.pinWrap}>
          <View style={styles.pin}>
            <PinIcon size={40} color={t.dark ? '#3cc7bd' : '#c8352e'} label="Pin" />
          </View>
        </View>
      </View>
      <View style={[styles.sheet, { backgroundColor: t.cardSolid, paddingBottom: insets.bottom + 14, borderTopColor: t.border }]}>
        <T muted style={{ fontSize: 13 }}>
          {centre ? 'Name this place' : 'Pinch and zoom, then move the map so the pin is on your spot.'}
        </T>
        {centre && (
          <View style={[styles.field, { borderColor: t.border, backgroundColor: t.dark ? 'rgba(0,0,0,0.3)' : '#ffffff' }]}>
            <TextInput
              value={name}
              onChangeText={(v) => {
                edited.current = true;
                setName(v);
              }}
              placeholder="Place name"
              placeholderTextColor={t.muted}
              accessibilityLabel="Place name"
              style={[styles.input, { color: t.text }]}
            />
            {looking && <ActivityIndicator size="small" color={t.muted} />}
          </View>
        )}
        <Pressable
          onPress={save}
          disabled={!centre}
          accessibilityRole="button"
          accessibilityState={{ disabled: !centre }}
          style={[styles.save, { backgroundColor: t.accent, opacity: centre ? 1 : 0.5 }]}>
          <T w="semibold" style={{ color: '#ffffff', fontSize: 15 }}>
            Save to My locations
          </T>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pinWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // The pin's point sits on the exact centre of the map.
  pin: { marginBottom: 30 },
  sheet: { padding: 16, gap: 10, borderTopWidth: 1 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  input: { flex: 1, fontSize: 15, fontFamily: FONT.regular, paddingVertical: 10, outlineStyle: 'none' } as object,
  save: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
