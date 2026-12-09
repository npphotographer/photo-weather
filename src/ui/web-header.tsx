import { router, usePathname } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useCurrentPlace } from './current-place';
import { MoonIcon, PinIcon, SunIcon } from './icons';
import { NAV_ITEMS, NavMenuButton } from './nav-menu';
import { PageBg } from './page';
import { T } from './text';
import { PAGE_MAX_WIDTH, useTheme, useThemeToggle } from './theme';

/** Height of the browser header; pages start below it. */
export const WEB_HEADER_HEIGHT = 64;

/**
 * Browser only (Neil, 2026-12-09): a fixed header at the top in place of the bottom tab bar, as
 * plain text over the page background (no coloured bar). The current place on the left; the
 * menu and the day/night button on the right. Narrow windows fold the menu into a button.
 */
export function WebHeader() {
  const t = useTheme();
  const toggle = useThemeToggle();
  const path = usePathname();
  const place = useCurrentPlace();
  const { width } = useWindowDimensions();
  const roomy = width >= 720;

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
            {place?.name ?? 'Lumia'}
          </T>
        </Pressable>

        <View style={styles.right}>
          {roomy &&
            NAV_ITEMS.map((it) => {
              const on = it.match(path) || (it.href === '/' && (path.startsWith('/spot') || path.startsWith('/place/')));
              return (
                <Pressable
                  key={it.label}
                  onPress={() => router.navigate(it.href)}
                  accessibilityRole="link"
                  accessibilityState={{ selected: on }}
                  style={({ pressed }) => [styles.link, pressed && { opacity: 0.7 }]}>
                  <T
                    w={on ? 'bold' : 'medium'}
                    style={[
                      { fontSize: 15, color: on ? t.onBg : t.muted },
                      on && { textDecorationLine: 'underline', textDecorationColor: t.accent } as object,
                    ]}>
                    {it.label}
                  </T>
                </Pressable>
              );
            })}
          <Pressable
            onPress={toggle}
            accessibilityRole="button"
            accessibilityLabel={t.dark ? 'Switch to day theme' : 'Switch to night theme'}
            style={styles.icon}>
            {t.dark ? <SunIcon size={20} color={t.onBg} /> : <MoonIcon size={20} color={t.onBg} />}
          </Pressable>
          {!roomy && <NavMenuButton force plain />}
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
    gap: 16,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, minHeight: 44 },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 },
  link: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
