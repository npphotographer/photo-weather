import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useCurrentPlace } from './current-place';
import { BellIcon, CalendarIcon, GearIcon, HomeIcon, PlacesIcon, RestartIcon } from './icons';
import { Overlay } from './overlay';
import { WEB_LAYOUT } from './platform';
import { T } from './text';
import { glass, useTheme } from './theme';

/**
 * The menu button sits at the top right of each page in the phone app, and in the fixed header
 * in the browser (Neil, 2026-12-10: the same menu on both). It opens a full-screen, animated
 * overlay of large icon buttons.
 */
export const USE_MENU = !WEB_LAYOUT;

type Item = { key: string; label: string; icon: (c: string) => ReactNode; match: (p: string) => boolean };

/** Neil's menu, in his order (2026-12-10). */
const ITEMS: Item[] = [
  { key: 'start', label: 'Start over', icon: (c) => <RestartIcon size={34} color={c} />, match: (p) => p.startsWith('/welcome') },
  {
    key: 'home',
    label: 'Home',
    icon: (c) => <HomeIcon size={34} color={c} />,
    match: (p) => p === '/' || p.startsWith('/spot') || p.startsWith('/place/'),
  },
  { key: 'places', label: 'My locations', icon: (c) => <PlacesIcon size={34} color={c} />, match: (p) => p.startsWith('/places') },
  { key: 'shoots', label: 'My shoots', icon: (c) => <CalendarIcon size={34} color={c} />, match: (p) => p.startsWith('/bookings') },
  { key: 'settings', label: 'My settings', icon: (c) => <GearIcon size={34} color={c} />, match: (p) => p.startsWith('/settings') },
  { key: 'alerts', label: 'My alerts', icon: (c) => <BellIcon size={34} color={c} />, match: (p) => p.startsWith('/alerts') },
];

const HREF: Record<string, Href> = { places: '/places', shoots: '/bookings', settings: '/settings', alerts: '/alerts' };

/** Round menu button (44 px). Renders nothing in the browser unless `force` (the web header). */
export function NavMenuButton({ force, plain }: { force?: boolean; plain?: boolean } = {}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const place = useCurrentPlace();
  if (!USE_MENU && !force) return null;
  const home = ITEMS[1];
  const atHome = home.match(path);
  const frame = plain ? { borderColor: 'transparent' } : { borderColor: t.border, backgroundColor: t.card };

  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {/* Quick Home button beside the menu (Neil, 2026-12-10); Home stays in the menu too. */}
      <Pressable
        onPress={() => goTo(home, path, place?.href)}
        accessibilityRole="button"
        accessibilityLabel="Home"
        accessibilityState={{ selected: atHome }}
        style={({ pressed }) => [styles.button, frame, pressed && { opacity: 0.7 }]}>
        <HomeIcon size={20} color={atHome ? t.accent : plain ? t.onBg : t.text} />
      </Pressable>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Menu"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.button,
          frame,
          pressed && { opacity: 0.7 },
        ]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={plain ? t.onBg : t.text} strokeWidth={2} strokeLinecap="round">
          <Path d="M4 7h16M4 12h16M4 17h16" />
        </Svg>
      </Pressable>
      {open && <MenuOverlay onClose={() => setOpen(false)} />}
    </View>
  );
}

/** Opens a menu item's screen (shared by the menu and the quick Home button). */
function goTo(it: Item, path: string, placeHref: Href | undefined) {
  if (it.key === 'start') {
    router.replace('/welcome');
    return;
  }
  if (it.match(path)) return;
  const href = it.key === 'home' ? (placeHref ?? '/') : HREF[it.key];
  // A place page sits on top of the screens: step off it first.
  if ((path.startsWith('/place/') || path.startsWith('/spot')) && router.canGoBack() && it.key !== 'home') router.back();
  router.navigate(href);
}

const NATIVE = Platform.OS !== 'web';

function MenuOverlay({ onClose }: { onClose: () => void }) {
  return <Overlay title="Menu" onClose={onClose}>{(close) => <MenuTiles close={close} />}</Overlay>;
}

/** The six buttons, rising into place one after another. */
function MenuTiles({ close }: { close: (then?: () => void) => void }) {
  const path = usePathname();
  const place = useCurrentPlace();
  const { width } = useWindowDimensions();
  const cols = width >= 720 ? 3 : 2;
  const gridW = Math.min(width - 40, cols === 3 ? 640 : 420);
  const tileW = (gridW - (cols - 1) * 14) / cols;
  const rise = useRef(ITEMS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        const d = still ? 0 : 1;
        Animated.stagger(
          45 * d,
          rise.map((v) => Animated.timing(v, { toValue: 1, duration: 380 * d, delay: 80 * d, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVE })),
        ).start();
      });
  }, [rise]);

  const go = (it: Item) => {
    if (it.match(path) && it.key !== 'start') return close();
    close(() => goTo(it, path, place?.href));
  };

  const t = useTheme();
  const onBg = t.text;
  return (
    <View style={styles.middle} pointerEvents="box-none">
      <View accessibilityRole="menu" style={[styles.grid, { width: gridW }]}>
        {ITEMS.map((it, i) => {
          const on = it.match(path);
          const v = rise[i];
          return (
            <Animated.View
              key={it.key}
              style={{
                width: tileW,
                opacity: v,
                transform: [
                  { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
                  { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
                ],
              }}>
              <Pressable
                onPress={() => go(it)}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: on }}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.tile,
                  glass(t, { borderRadius: 8 }),
                  on && { backgroundColor: 'rgba(255,255,255,0.14)', borderColor: t.accent, borderWidth: 1 },
                  (pressed || hovered) && { backgroundColor: 'rgba(255,255,255,0.16)' },
                ]}>
                {it.icon(on ? t.accent : onBg)}
                <T w="medium" style={{ fontSize: 16, color: onBg, textAlign: 'center' }}>
                  {it.label}
                </T>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: {
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
});
