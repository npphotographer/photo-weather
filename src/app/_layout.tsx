import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { FONT } from '@/ui/text';
import { ThemeRoot, useTheme } from '@/ui/theme';
import { UnitsRoot } from '@/ui/units';

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Outfit_600SemiBold });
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
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, background: t.bg, card: t.bg, text: t.text, primary: t.accent, border: t.border },
      }}>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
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
      </Stack>
    </ThemeProvider>
  );
}
