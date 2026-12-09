import { router, usePathname, type Href } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { WEB_LAYOUT } from './platform';
import { T } from './text';
import { useTheme } from './theme';

/**
 * Neil (2026-12-09): the phone app uses a top-right menu instead of bottom tabs. The browser
 * version has a fixed header at the top instead (src/ui/web-header.tsx), so pages show no menu
 * button there.
 */
export const USE_MENU = !WEB_LAYOUT;

export const NAV_ITEMS: { label: string; href: Href; match: (p: string) => boolean }[] = [
  { label: 'Forecast', href: '/', match: (p) => p === '/' },
  { label: 'My places', href: '/places', match: (p) => p.startsWith('/places') || p.startsWith('/place/') },
  { label: 'My bookings', href: '/bookings', match: (p) => p.startsWith('/bookings') },
  { label: 'Settings', href: '/settings', match: (p) => p.startsWith('/settings') },
];

/** Round menu button (same size as the theme button). Renders nothing on the web. */
export function NavMenuButton({ force, plain }: { force?: boolean; plain?: boolean } = {}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  if (!USE_MENU && !force) return null;

  const go = (href: Href) => {
    setOpen(false);
    if (path.startsWith('/place/')) router.back();
    router.navigate(href);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Menu"
        accessibilityState={{ expanded: open }}
        style={[styles.button, plain ? { borderColor: 'transparent' } : { borderColor: t.border, backgroundColor: t.card }]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={t.text} strokeWidth={2.2}>
          <Path d="M4 7h16M4 12h16M4 17h16" />
        </Svg>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} statusBarTranslucent navigationBarTranslucent>
        <Pressable style={styles.dim} onPress={() => setOpen(false)} accessibilityLabel="Close menu" />
        <View
          accessibilityRole="menu"
          style={[styles.menu, { top: insets.top + 64, backgroundColor: t.dark ? '#26292e' : '#ffffff' }]}>
          {NAV_ITEMS.map((it) => {
            const on = it.match(path);
            return (
              <Pressable
                key={it.label}
                onPress={() => go(it.href)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
                style={[styles.item, on && { backgroundColor: t.dark ? 'rgba(60,199,189,0.15)' : 'rgba(15,133,125,0.1)' }]}>
                <T w="semibold" style={{ fontSize: 16, color: on ? t.accent : t.text }}>
                  {it.label}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.25)' },
  menu: { position: 'absolute', right: 16, width: 210, borderRadius: 14, paddingVertical: 6, overflow: 'hidden', elevation: 8, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  item: { minHeight: 48, paddingHorizontal: 18, justifyContent: 'center' },
});
