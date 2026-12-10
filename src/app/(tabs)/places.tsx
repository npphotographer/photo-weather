import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { moveItem } from '@/lib/reorder';
import { loadLocations, removeLocation, saveLocations } from '@/lib/storage';
import type { SavedLocation } from '@/lib/types';
import { NavMenuButton } from '@/ui/nav-menu';
import { PlaceList } from '@/ui/place-list';
import { T } from '@/ui/text';
import { useTheme, PAGE_MAX_WIDTH } from '@/ui/theme';
import { PageBg } from '@/ui/page';

/**
 * My locations: the places saved with the heart on a forecast, in the user's own order. Just the
 * saved list, with no search here (Neil, 2026-12-10), and Edit at the bottom.
 */
export default function PlacesScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [places, setPlaces] = useState<SavedLocation[] | null>(null);
  const [editing, setEditing] = useState(false);
  const [scroll, setScroll] = useState(true);
  // The last place taken off with its heart, so it can be put back (Undo).
  const [undo, setUndo] = useState<{ place: SavedLocation; index: number } | null>(null);

  // Reload whenever the tab is shown (a place may have been added on the map screen).
  useFocusEffect(
    useCallback(() => {
      loadLocations().then((l) => setPlaces(l));
    }, []),
  );

  const update = (next: SavedLocation[]) => {
    setPlaces(next);
    saveLocations(next);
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
          <NavMenuButton />
        </View>

        {places && places.length === 0 && (
          <View style={[styles.empty, { backgroundColor: t.card }]}>
            <T style={{ fontSize: 15, lineHeight: 21 }}>
              No saved locations yet. Search for a place, then tap the heart beside its name on the forecast to keep it here.
            </T>
          </View>
        )}

        {undo && (
          <View accessibilityRole="alert" style={[styles.empty, styles.undo, { backgroundColor: t.card }]}>
            <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{`${undo.place.name} removed from My locations.`}</T>
            <Pressable
              onPress={() => {
                const next = [...(places ?? [])];
                next.splice(Math.min(undo.index, next.length), 0, undo.place);
                update(next);
                setUndo(null);
              }}
              accessibilityRole="button"
              hitSlop={8}
              style={{ minHeight: 36, justifyContent: 'center' }}>
              <T w="semibold" style={{ fontSize: 14, color: t.accent }}>
                Undo
              </T>
            </Pressable>
          </View>
        )}

        {places && places.length > 0 && (
          <PlaceList
            places={places}
            editing={editing}
            onDragging={(d) => setScroll(!d)}
            onMove={(from, to) => update(moveItem(places, from, to))}
            // Every place here is saved, so its heart is always filled: tapping it takes the
            // place off the list, with Undo (Neil, 2026-12-10; replaces the top-three favourites).
            onUnsave={(id) => {
              const index = places.findIndex((p) => p.id === id);
              if (index < 0) return;
              setUndo({ place: places[index], index });
              update(places.filter((p) => p.id !== id));
            }}
            onRemove={(id) => {
              const next = places.filter((p) => p.id !== id);
              setPlaces(next);
              setUndo(null);
              if (next.length === 0) setEditing(false);
              removeLocation(id);
            }}
          />
        )}

        {!!places?.length && (
          <Pressable
            onPress={() => setEditing(!editing)}
            accessibilityRole="button"
            style={[styles.pill, { backgroundColor: t.card, alignSelf: 'center', marginTop: 6 }]}
          >
            <T w="semibold" style={{ fontSize: 14 }}>
              {editing ? 'Done' : 'Edit list'}
            </T>
          </Pressable>
        )}
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 32, gap: 10, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 4 },
  pill: { minHeight: 44, paddingHorizontal: 16, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  empty: { borderRadius: 14, padding: 14 },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
});
