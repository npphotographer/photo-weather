import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useCurrentPlace } from './current-place';
import { MoonIcon, PinIcon, SunIcon } from './icons';
import { NavMenuButton } from './nav-menu';
import { PageBg } from './page';
import { SavePlaceButton } from './save-place';
import { T } from './text';
import { PAGE_MAX_WIDTH, useTheme, useThemeToggle } from './theme';

/** Height of the browser header; pages start below it. */
export const WEB_HEADER_HEIGHT = 64;

/**
 * Browser only: a fixed header at the top, as plain text over the page background. The current
 * place on the left, with its heart on a forecast page; the day/night button and the same menu
 * button as the phone app on the right (Neil, 2026-12-10, in place of the row of text links).
 */
export function WebHeader() {
  const t = useTheme();
  const toggle = useThemeToggle();
  const path = usePathname();
  const place = useCurrentPlace();
  const onForecast = path === '/' || path.startsWith('/spot') || path.startsWith('/place/');

  return (
    <PageBg offset={0} fill={false} style={styles.bar}>
      <View style={styles.inner}>
        <Pressable
          onPress={() => router.navigate(place?.href ?? '/')}
          accessibilityRole="link"
          accessibilityLabel={place ? `Forecast for ${place.name}` : 'Forecast'}
          style={styles.place}>
          <PinIcon size={18} color={t.onBg} />
          <T w="bold" style={{ fontSize: 18, color: t.onBg, flexShrink: 1 }} numberOfLines={1}>
            {place?.name ?? 'MyKoki'}
          </T>
        </Pressable>
        {place && onForecast && <SavePlaceButton place={place} />}

        <View style={styles.right}>
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={t.dark ? 'Switch to day theme' : 'Switch to night theme'}
            style={styles.icon}>
            {t.dark ? <SunIcon size={20} color={t.onBg} /> : <MoonIcon size={20} color={t.onBg} />}
          </Pressable>
          <NavMenuButton force plain />
        </View>
      </View>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  bar: { height: WEB_HEADER_HEIGHT, justifyContent: 'center' },
  inner: {
    width: '100%',
    maxWidth: PAGE_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 44 },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
