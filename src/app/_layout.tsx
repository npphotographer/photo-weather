import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { useTheme } from '@/ui/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const t = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background: t.bg, card: t.bg, text: t.ink, primary: t.accent, border: t.line } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontWeight: '700' } }}>
        <Stack.Screen name="index" options={{ title: 'Photo Weather' }} />
        <Stack.Screen name="add" options={{ title: 'Add a location', presentation: 'modal' }} />
        <Stack.Screen name="location/[id]" options={{ title: '' }} />
        <Stack.Screen name="credits" options={{ title: 'Data credits' }} />
      </Stack>
    </ThemeProvider>
  );
}
