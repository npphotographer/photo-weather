import { createContext, useCallback, useContext, useId, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { GlowBackdrop } from './glow';
import { useTheme } from './theme';

/**
 * How far down the window this background starts. The browser's fixed header (above every page)
 * sets it, so the header's gradient and the page's gradient join without a seam.
 */
const OffsetCtx = createContext(0);
export const PageBgOffset = OffsetCtx.Provider;

/**
 * The page background: the still warm (day) or cool (night) glow (Neil, 2026-12-10). It is sized
 * to the window, so it stays put while the page scrolls over it, and the browser header shows the
 * top of the same glow.
 */
export function PageBg({
  children,
  style,
  offset,
  fill = true,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  offset?: number;
  /** Fill the space it's given (a page); false for a bar of its own height. */
  fill?: boolean;
}) {
  const t = useTheme();
  const { width, height } = useWindowDimensions();
  const ctxOffset = useContext(OffsetCtx);
  const top = offset ?? ctxOffset;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={[fill && { flex: 1 }, { backgroundColor: t.bg, overflow: 'hidden' }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { top: -top, height, bottom: undefined }]}>
        <GlowBackdrop width={width} height={height} tone={t.glow} lifted={t.lifted} id={`g${id}`} />
      </View>
      {children}
    </View>
  );
}

/**
 * Maps inside a scrolling page: while a finger is on the map the page stops scrolling, so a drag
 * moves the map instead of being taken over by the page (Android "glitchy map", Neil 2026-12-09).
 */
const LockCtx = createContext<(locked: boolean) => void>(() => {});
export const MapScrollLock = LockCtx.Provider;

/** For the page: `scrollEnabled` and the setter to give MapScrollLock. */
export function useMapScrollLock() {
  const [locked, setLocked] = useState(false);
  return { scrollEnabled: !locked, setLocked };
}

/** Touch handlers for the View that holds a map. */
export function useMapTouch() {
  const lock = useContext(LockCtx);
  const on = useCallback(() => lock(true), [lock]);
  const off = useCallback(() => lock(false), [lock]);
  return { onTouchStart: on, onTouchEnd: off, onTouchCancel: off };
}
