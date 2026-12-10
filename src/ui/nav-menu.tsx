import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useCurrentPlace } from './current-place';
import { BellIcon, CalendarIcon, CloseIcon, GearIcon, HomeIcon, PlacesIcon, RestartIcon } from './icons';
import { WEB_LAYOUT } from './platform';
import { T } from './text';
import { useTheme } from './theme';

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
  { key: 'settings', label: 'Settings', icon: (c) => <GearIcon size={34} color={c} />, match: (p) => p.startsWith('/settings') },
  { key: 'alerts', label: 'My alerts', icon: (c) => <BellIcon size={34} color={c} />, match: (p) => p.startsWith('/alerts') },
];

const HREF: Record<string, Href> = { places: '/places', shoots: '/bookings', settings: '/settings', alerts: '/alerts' };

/** Round menu button (44 px). Renders nothing in the browser unless `force` (the web header). */
export function NavMenuButton({ force, plain }: { force?: boolean; plain?: boolean } = {}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  if (!USE_MENU && !force) return null;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Menu"
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.button,
          plain ? { borderColor: 'transparent' } : { borderColor: t.border, backgroundColor: t.card },
          pressed && { opacity: 0.7 },
        ]}>
        <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={plain ? t.onBg : t.text} strokeWidth={2} strokeLinecap="round">
          <Path d="M4 7h16M4 12h16M4 17h16" />
        </Svg>
      </Pressable>
      {open && <MenuOverlay onClose={() => setOpen(false)} />}
    </>
  );
}

const NATIVE = Platform.OS !== 'web';

function MenuOverlay({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const place = useCurrentPlace();
  const { width } = useWindowDimensions();
  const cols = width >= 720 ? 3 : 2;
  const gridW = Math.min(width - 40, cols === 3 ? 640 : 420);
  const tileW = (gridW - (cols - 1) * 14) / cols;

  // Opening: the backdrop fades in, then the buttons rise into place one after another.
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(ITEMS.map(() => new Animated.Value(0))).current;
  const closing = useRef(false);

  useEffect(() => {
    let still = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((r) => {
        still = r;
        const d = still ? 0 : 1;
        Animated.parallel([
          Animated.timing(fade, { toValue: 1, duration: 220 * d, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
          Animated.stagger(
            45 * d,
            rise.map((v) =>
              Animated.timing(v, { toValue: 1, duration: 380 * d, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVE }),
            ),
          ),
        ]).start();
      });
  }, [fade, rise]);

  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(fade, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(() => {
      onClose();
      then?.();
    });
  };

  const go = (it: Item) => {
    if (it.match(path) && it.key !== 'start') return close();
    close(() => {
      if (it.key === 'start') {
        router.replace('/welcome');
        return;
      }
      const href = it.key === 'home' ? (place?.href ?? '/') : HREF[it.key];
      // A place page sits on top of the screens: step off it first.
      if ((path.startsWith('/place/') || path.startsWith('/spot')) && router.canGoBack() && it.key !== 'home') router.back();
      router.navigate(href);
    });
  };

  const tileBg = 'rgba(255,255,255,0.10)';
  const onBg = '#ffffff';
  const sky = t.dark ? ['#0b1430', '#13234a', '#1c2f5e'] : ['#3b4652', '#7d726b', '#c27a45'];

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: sky[1] }]} />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="menusky" x1="0.1" y1="0" x2="0.6" y2="1">
              {sky.map((c, i) => (
                <Stop key={c} offset={i / (sky.length - 1)} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#menusky)" />
        </Svg>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close menu" />

        <View style={[styles.top, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
          <T w="medium" style={{ fontSize: 15, color: 'rgba(255,255,255,0.75)', letterSpacing: 2 }}>
            MENU
          </T>
          <Pressable
            onPress={() => close()}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
            style={({ pressed }) => [styles.button, { borderColor: 'rgba(255,255,255,0.3)' }, pressed && { opacity: 0.7 }]}>
            <CloseIcon size={20} color={onBg} />
          </Pressable>
        </View>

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
                      { backgroundColor: on ? 'rgba(255,255,255,0.22)' : tileBg, borderColor: on ? '#ffd9b0' : 'rgba(255,255,255,0.14)' },
                      (pressed || hovered) && { backgroundColor: 'rgba(255,255,255,0.2)' },
                    ]}>
                    {it.icon(on ? '#ffd9b0' : onBg)}
                    <T w="medium" style={{ fontSize: 16, color: onBg, textAlign: 'center' }}>
                      {it.label}
                    </T>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  tile: {
    aspectRatio: 1.15,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
});
