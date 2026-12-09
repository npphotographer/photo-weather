import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { zonedMidnight } from '@/lib/sun-path';
import { dayKey, formatDay } from '@/lib/time';
import { CloudMapView } from '@/ui/cloud-map-view';
import { BackIcon } from '@/ui/icons';
import { MapScrollLock, PageBg, useMapScrollLock } from '@/ui/page';
import { T } from '@/ui/text';
import { PAGE_MAX_WIDTH, useTheme } from '@/ui/theme';

/**
 * Cloud map as a page of its own (for links). The Forecast page opens the same map in place
 * (Neil, 2026-12-09).
 */
export default function CloudMapScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const lock = useMapScrollLock();
  const p = useLocalSearchParams<{ lat: string; lon: string; name?: string; day: string; tz?: string }>();
  const tz = p.tz || 'Europe/London';
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(p.day)) ? String(p.day) : dayKey(Date.now(), tz);
  const dateText = formatDay(zonedMidnight(key, tz) + 12 * 3600_000, tz);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <PageBg>
      <MapScrollLock value={lock.setLocked}>
        <ScrollView
          scrollEnabled={lock.scrollEnabled}
          style={{ flex: 1 }}
          contentContainerStyle={[styles.page, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.header}>
            <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back to forecast" style={[styles.back, { backgroundColor: t.card }]}>
              <BackIcon size={20} color={t.text} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <T w="bold" style={{ fontSize: 20, color: t.onBg }}>
                Cloud map
              </T>
              <T muted style={{ fontSize: 12 }} numberOfLines={1}>
                {[p.name ? `Around ${p.name}` : null, dateText].filter(Boolean).join(' · ')}
              </T>
            </View>
          </View>
          <CloudMapView lat={Number(p.lat)} lon={Number(p.lon)} dayKey={key} tz={tz} />
        </ScrollView>
      </MapScrollLock>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 10, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 4 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
