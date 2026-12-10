import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Place } from '@/lib/geocode';
import { favouritesFirst, MAX_FAVOURITES, toggleFavourite } from '@/lib/favourites';
import { moveItem } from '@/lib/reorder';
import { loadLocations, newId, removeLocation, saveLocations } from '@/lib/storage';
import type { SavedLocation } from '@/lib/types';
import { AddPlacePanel } from '@/ui/add-place';
import { PlusIcon } from '@/ui/icons';
import { NavMenuButton } from '@/ui/nav-menu';
import { PlaceList } from '@/ui/place-list';
import { T } from '@/ui/text';
import { useTheme, PAGE_MAX_WIDTH } from '@/ui/theme';
import { PageBg } from '@/ui/page';

/** My places: a simple list of names, in the user's own order (approved mock-up 2026-12-08). */
export default function PlacesScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [places, setPlaces] = useState<SavedLocation[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [scroll, setScroll] = useState(true);
  const [full, setFull] = useState(false);

  // Reload whenever the tab is shown (a place may have been added on the map screen).
  useFocusEffect(
    useCallback(() => {
      loadLocations().then((l) => setPlaces(favouritesFirst(l)));
    }, []),
  );

  const update = (next: SavedLocation[]) => {
    setPlaces(next);
    saveLocations(next);
  };

  const add = (p: Place) => {
    const loc: SavedLocation = { id: newId(), name: p.name, latitude: p.latitude, longitude: p.longitude, createdAt: Date.now() };
    update([...(places ?? []), loc]);
    setAdding(false);
  };

  return (
    <PageBg>
      <ScrollView
        scrollEnabled={scroll}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 20 }]}
      >
        <View style={styles.header}>
          <T w="bold" style={{ fontSize: 24 }} accessibilityRole="header">
            My locations
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {!!places?.length && (
              <Pressable
                onPress={() => {
                  setEditing(!editing);
                  setAdding(false);
                }}
                accessibilityRole="button"
                style={[styles.pill, { backgroundColor: t.card }]}
              >
                <T w="semibold" style={{ fontSize: 14 }}>
                  {editing ? 'Done' : 'Edit'}
                </T>
              </Pressable>
            )}
            <NavMenuButton />
          </View>
        </View>

        {!editing && (
          <Pressable
            onPress={() => setAdding(!adding)}
            accessibilityRole="button"
            accessibilityState={{ expanded: adding }}
            style={[styles.add, { borderColor: t.dark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)' }]}
          >
            <PlusIcon size={20} color={t.text} />
            <T w="semibold" style={{ fontSize: 15 }}>
              Add a location
            </T>
          </Pressable>
        )}

        {adding && !editing && <AddPlacePanel onPick={add} />}

        {places && places.length === 0 && !adding && (
          <View style={[styles.empty, { backgroundColor: t.card }]}>
            <T style={{ fontSize: 15, lineHeight: 21 }}>
              Save the places you shoot. Search by name or postcode, or drop a pin on the map. Tap a place to see its full forecast.
            </T>
          </View>
        )}

        {full && (
          <Pressable onPress={() => setFull(false)} accessibilityRole="alert" style={[styles.empty, { backgroundColor: t.card }]}>
            <T style={{ fontSize: 14, lineHeight: 20 }}>
              {`You can have up to ${MAX_FAVOURITES} favourites. Tap a red heart to remove one first.`}
            </T>
          </Pressable>
        )}

        {places && places.length > 0 && (
          <PlaceList
            places={places}
            editing={editing}
            onDragging={(d) => setScroll(!d)}
            // Favourites stay at the top, whatever is dragged where.
            onMove={(from, to) => update(favouritesFirst(moveItem(places, from, to)))}
            onFavourite={(id) => {
              const r = toggleFavourite(places, id);
              setFull(r.full);
              if (!r.full) update(r.list);
            }}
            onRemove={(id) => {
              const next = places.filter((p) => p.id !== id);
              setPlaces(next);
              if (next.length === 0) setEditing(false);
              removeLocation(id);
            }}
          />
        )}
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 32, gap: 10, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 4 },
  pill: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  add: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  empty: { borderRadius: 14, padding: 14 },
});
