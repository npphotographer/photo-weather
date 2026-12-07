import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { searchPlaces, type Place } from '@/lib/geocode';
import { newId, upsertLocation } from '@/lib/storage';
import { LIGHT_GOALS, type LightGoal } from '@/lib/types';
import { Button, Card, Chip, SectionTitle } from '@/ui/components';
import { useTheme } from '@/ui/theme';

export default function AddLocationScreen() {
  const t = useTheme();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Place | null>(null);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState<LightGoal>('direct-sun');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (picked) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      if (query.trim().length < 2) return setResults([]);
      setSearching(true);
      try {
        setResults(await searchPlaces(query, ctrl.signal));
        setMessage(null);
      } catch (e) {
        if (!ctrl.signal.aborted) setMessage((e as Error).message);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, picked]);

  async function useMyLocation() {
    setMessage(null);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return setMessage('Location permission was not given.');
    try {
      const pos = await Location.getCurrentPositionAsync({});
      choose({
        name: 'Current location',
        detail: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
      });
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  function choose(p: Place) {
    setPicked(p);
    setName(p.name);
  }

  async function save() {
    if (!picked) return;
    await upsertLocation({
      id: newId(),
      name: name.trim() || picked.name,
      latitude: picked.latitude,
      longitude: picked.longitude,
      goal,
      createdAt: Date.now(),
    });
    router.back();
  }

  const input = [styles.input, { color: t.ink, borderColor: t.line, backgroundColor: t.card }];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      {!picked ? (
        <>
          <TextInput
            style={input}
            placeholder="Search for a town, landmark or postcode area"
            placeholderTextColor={t.muted}
            value={query}
            onChangeText={setQuery}
            autoFocus
          />
          <View style={{ marginTop: 10 }}>
            <Button label="Use my current location" kind="plain" onPress={useMyLocation} />
          </View>
          {searching && <ActivityIndicator style={{ marginTop: 16 }} color={t.accent} />}
          <View style={{ marginTop: 12 }}>
            {results.map((r) => (
              <Pressable key={`${r.latitude},${r.longitude}`} onPress={() => choose(r)} accessibilityRole="button">
                <Card>
                  <Text style={{ color: t.ink, fontSize: 16, fontWeight: '600' }}>{r.name}</Text>
                  <Text style={{ color: t.muted, fontSize: 14 }}>{r.detail}</Text>
                </Card>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <>
          <Card>
            <Text style={{ color: t.muted, fontSize: 14 }}>{picked.detail}</Text>
            <Text style={{ color: t.muted, fontSize: 13, marginTop: 2 }}>
              {picked.latitude.toFixed(4)}, {picked.longitude.toFixed(4)}
            </Text>
            <Pressable onPress={() => setPicked(null)} accessibilityRole="button">
              <Text style={{ color: t.accent, fontWeight: '600', marginTop: 8 }}>Change place</Text>
            </Pressable>
          </Card>
          <SectionTitle>Name</SectionTitle>
          <TextInput style={input} value={name} onChangeText={setName} placeholder="e.g. Tower Bridge, north bank" placeholderTextColor={t.muted} />
          <SectionTitle>Light you want</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {LIGHT_GOALS.map((g) => (
              <Chip key={g.id} label={g.label} selected={goal === g.id} onPress={() => setGoal(g.id)} />
            ))}
          </View>
          <Text style={{ color: t.muted, fontSize: 14, marginBottom: 20 }}>
            {LIGHT_GOALS.find((g) => g.id === goal)?.description}. You can change this later.
          </Text>
          <Button label="Save location" onPress={save} />
        </>
      )}
      {message && <Text style={{ color: t.poor, marginTop: 12 }}>{message}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, fontSize: 16 },
});
