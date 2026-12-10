import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertToggles } from '@/ui/alert-prefs';
import { BellIcon } from '@/ui/icons';
import { NavMenuButton } from '@/ui/nav-menu';
import { PageBg } from '@/ui/page';
import { T } from '@/ui/text';
import { PAGE_MAX_WIDTH, useTheme } from '@/ui/theme';

/**
 * My alerts (Neil, 2026-12-10): the weather alert choices for booked shoots, which used to sit on
 * My bookings and Settings. The alerts themselves are sent once the alerts service is built (stage 6).
 */
export default function AlertsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.titleRow}>
          <T w="bold" style={{ fontSize: 24 }} accessibilityRole="header">
            My alerts
          </T>
          <NavMenuButton />
        </View>

        <View style={[styles.card, { backgroundColor: t.card, gap: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <BellIcon size={24} color={t.text} />
            <T w="bold" style={{ fontSize: 15, flex: 1 }}>
              Weather alerts
            </T>
          </View>
          <T style={{ fontSize: 14, lineHeight: 20 }}>
            Enable alerts to be notified about weather forecasts and changes that could impact your planned shoots.
          </T>
          <AlertToggles />
          <T muted style={{ fontSize: 12, lineHeight: 17 }}>
            Alerts cover every shoot on My shoots. Your choices are saved now; the alerts themselves start in a later update.
          </T>
        </View>
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 4, minHeight: 44 },
  card: { borderRadius: 14, padding: 14 },
});
