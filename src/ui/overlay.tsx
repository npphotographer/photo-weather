import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlowBackdrop } from './glow';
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

  const { width, height } = useWindowDimensions();

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => close()} statusBarTranslucent navigationBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
        {/* The same glow as the pages behind it (Neil, 2026-12-10). */}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }]} />
        <GlowBackdrop width={width} height={height} tone={t.glow} lifted={t.lifted} id="overlay" />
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
