import { Tabs } from 'expo-router/js-tabs';

import { FONT } from '@/ui/text';
import { useTheme } from '@/ui/theme';

/** Four text tabs, as on the approved mock-ups. */
export default function TabsLayout() {
  const t = useTheme();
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
        tabBarStyle: { backgroundColor: t.cardSolid, borderTopColor: t.border, height: 60, paddingTop: 6 },
        sceneStyle: { backgroundColor: t.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Forecast' }} />
      <Tabs.Screen name="places" options={{ title: 'My places' }} />
      <Tabs.Screen name="bookings" options={{ title: 'My bookings' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
