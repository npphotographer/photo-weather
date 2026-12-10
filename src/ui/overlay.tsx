import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { CloseIcon } from './icons';
import { T } from './text';
import { useTheme } from './theme';

const NATIVE = Platform.OS !== 'web';

/**
 * A full-screen overlay over a warm sky (night: midnight blue), fading in, with a title at the
 * top left and a close button at the top right. Used by the menu and by "Search new location"
 * (Neil, 2026-12-10). `children` gets `close(then?)`, which fades out before calling `then`.
 */
export function Overlay({
  title,
  onClose,
  children,
  dismissOnBackdrop = true,
}: {
  title: string;
  onClose: () => void;
  children: (close: (then?: () => void) => void, reduceMotion: boolean) => ReactNode;
  dismissOnBackdrop?: boolean;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const still = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((r) => {
        still.current = r;
        Animated.timing(fade, { toValue: 1, duration: r ? 0 : 220, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
      });
  }, [fade]);

  const close = (then?: () => void) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(fade, { toValue: 0, duration: 160, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE }).start(() => {
      onClose();
      then?.();
    });
  };

  const sky = t.dark ? ['#0b1430', '#13234a', '#1c2f5e'] : ['#3b4652', '#7d726b', '#c27a45'];

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: sky[1] }]} />
        <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="overlaysky" x1="0.1" y1="0" x2="0.6" y2="1">
              {sky.map((c, i) => (
                <Stop key={c} offset={i / (sky.length - 1)} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#overlaysky)" />
        </Svg>
        {dismissOnBackdrop && <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close" />}

        <View style={[styles.top, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
          <T w="medium" style={{ fontSize: 15, color: 'rgba(255,255,255,0.75)', letterSpacing: 2 }}>
            {title.toUpperCase()}
          </T>
          <Pressable
            onPress={() => close()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}>
            <CloseIcon size={20} color="#ffffff" />
          </Pressable>
        </View>
        {children(close, still.current)}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
