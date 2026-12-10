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
        sceneStyle: { backgroundColor: t.bg },
        // Phone app: screens are switched from the top-right menu; browser: from the fixed
        // header at the top (Neil, 2026-12-09). So the bottom bar is never shown.
        tabBarStyle: { display: 'none' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Forecast' }} />
      <Tabs.Screen name="places" options={{ title: 'My locations' }} />
      <Tabs.Screen name="bookings" options={{ title: 'My shoots' }} />
      <Tabs.Screen name="settings" options={{ title: 'My settings' }} />
      <Tabs.Screen name="alerts" options={{ title: 'My alerts' }} />
    </Tabs>
  );
}
