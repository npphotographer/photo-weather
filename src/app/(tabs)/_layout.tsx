import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { USE_MENU } from '@/ui/nav-menu';
import { FONT } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** Four text tabs, as on the approved mock-ups. */
export default function TabsLayout() {
  const t = useTheme();
  // Android draws the app behind its own navigation bar (edge to edge), so the tab bar must
  // grow by that bar's height; a fixed height pushed the labels out of sight on phones.
  const bottom = useSafeAreaInsets().bottom;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        tabBarIcon: () => null,
        tabBarIconStyle: { display: 'none' },
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontFamily: FONT.semibold, fontSize: 13 },
        tabBarStyle: { backgroundColor: t.cardSolid, borderTopColor: t.border, height: 56 + bottom, paddingTop: 6, paddingBottom: bottom + 6 },
        sceneStyle: { backgroundColor: t.bg },
        // Phone app: screens are switched from the top-right menu instead (Neil, 2026-12-09).
        ...(USE_MENU ? { tabBarStyle: { display: 'none' } } : {}),
      }}>
      <Tabs.Screen name="index" options={{ title: 'Forecast' }} />
      <Tabs.Screen name="places" options={{ title: 'My places' }} />
      <Tabs.Screen name="bookings" options={{ title: 'My bookings' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
