import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { bestSlots, headline } from '@/lib/score';
import { loadLocations } from '@/lib/storage';
import { formatDay, formatTime } from '@/lib/time';
import { LIGHT_GOALS, type SavedLocation } from '@/lib/types';
import { Attribution, Button, Card, ScoreBadge } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { useForecast } from '@/ui/use-forecast';

export default function LocationsScreen() {
  const t = useTheme();
  const [locations, setLocations] = useState<SavedLocation[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadLocations().then(setLocations);
    }, []),
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        contentContainerStyle={styles.list}
        data={locations ?? []}
        keyExtractor={(l) => l.id}
        renderItem={({ item }) => <LocationRow loc={item} />}
        ListHeaderComponent={
          <Text style={{ color: t.muted, fontSize: 15, marginBottom: 12 }}>
            Best time to shoot at each of your locations over the next 15 days.
          </Text>
        }
        ListEmptyComponent={
          locations === null ? undefined : (
            <Card>
              <Text style={{ color: t.ink, fontSize: 17, fontWeight: '600', marginBottom: 6 }}>No locations yet</Text>
              <Text style={{ color: t.muted, fontSize: 15 }}>
                Add a place you shoot, choose the light you want, and the app finds the best times.
              </Text>
            </Card>
          )
        }
        ListFooterComponent={
          <View style={{ marginTop: 8 }}>
            <Button label="Add a location" onPress={() => router.push('/add')} />
            <Attribution />
          </View>
        }
      />
    </View>
  );
}

function LocationRow({ loc }: { loc: SavedLocation }) {
  const t = useTheme();
  const { scores, forecast, loading, error } = useForecast(loc);
  const best = bestSlots(scores, 1)[0];
  const tz = forecast?.timezone ?? 'Europe/London';
  const goal = LIGHT_GOALS.find((g) => g.id === loc.goal)?.label;

  return (
    <Link href={{ pathname: '/location/[id]', params: { id: loc.id } }} asChild>
      <Pressable accessibilityRole="button">
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={{ color: t.ink, fontSize: 17, fontWeight: '700' }} numberOfLines={1}>
              {loc.name}
            </Text>
            <Text style={{ color: t.muted, fontSize: 14, marginTop: 2 }}>{goal}</Text>
            <Text style={{ color: t.ink, fontSize: 15, marginTop: 6 }} numberOfLines={2}>
              {best
                ? `Best: ${formatDay(best.time, tz)} ${formatTime(best.time, tz)} · ${headline(best)}`
                : loading
                  ? 'Loading forecast…'
                  : error
                    ? `Could not load: ${error}`
                    : 'No good slot in the next 15 days'}
            </Text>
          </View>
          <ScoreBadge score={best?.score ?? null} />
        </Card>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
});
