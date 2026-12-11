import { Outfit_300Light, Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, useFonts } from '@expo-google-fonts/outfit';
import { JosefinSans_200ExtraLight, JosefinSans_300Light } from '@expo-google-fonts/josefin-sans';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { PageBgOffset } from '@/ui/page';
import { WEB_LAYOUT } from '@/ui/platform';
import { IdleRestart } from '@/ui/idle-restart';
import { FONT } from '@/ui/text';
import { ThemeRoot, useTheme } from '@/ui/theme';
import { UnitsRoot } from '@/ui/units';
import { WEB_HEADER_HEIGHT, WebHeader } from '@/ui/web-header';

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    JosefinSans_200ExtraLight,
    JosefinSans_300Light,
  });
  if (!loaded && !error) return null;
  return (
    <ThemeRoot>
      <UnitsRoot>
        <Navigation />
      </UnitsRoot>
    </ThemeRoot>
  );
}

function Navigation() {
  const t = useTheme();
  const base = t.dark ? DarkTheme : DefaultTheme;
  // Browser: a fixed header above every page except the welcome page (Neil, 2026-12-09).
  const path = usePathname();
  const header = WEB_LAYOUT && !path.startsWith('/welcome');
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, background: t.bg, card: t.bg, text: t.text, primary: t.accent, border: t.border },
      }}
    >
      <StatusBar style={t.dark ? 'light' : 'dark'} />
      <IdleRestart />
      <View style={{ flex: 1 }}>
        {header && <WebHeader />}
        <PageBgOffset value={header ? WEB_HEADER_HEIGHT : 0}>
          <View style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
            <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: FONT.bold } }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
              <Stack.Screen name="spot" options={{ headerShown: false }} />
              <Stack.Screen name="place/[id]" options={{ headerShown: false }} />
              <Stack.Screen name="sun-tracker" options={{ headerShown: false }} />
              <Stack.Screen name="cloud-map" options={{ headerShown: false }} />
              <Stack.Screen name="pick-on-map" options={{ title: 'Search by map' }} />
              <Stack.Screen name="credits" options={{ title: 'Data sources and credits' }} />
              <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
              <Stack.Screen name="about" options={{ title: 'About Kosen' }} />
            </Stack>
          </View>
        </PageBgOffset>
      </View>
    </ThemeProvider>
  );
}
