import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from './theme';

/**
 * One typeface everywhere: Outfit, a step lighter than before (Neil, 2026-12-10: "try a thinner /
 * lighter typeface"). Outfit is the welcome page's name font, under the SIL Open Font Licence
 * (free to use and ship in apps), loaded from @expo-google-fonts/outfit. Each weight is its own
 * font file on phones. Before this the app used Inter 400/500/600/700.
 */
export const FONT = {
  regular: 'Outfit_300Light',
  medium: 'Outfit_400Regular',
  semibold: 'Outfit_500Medium',
  bold: 'Outfit_600SemiBold',
} as const;

/**
 * A soft dark halo behind every line so the light text keeps its punch over the brightest part of
 * the glow (Neil, 2026-12-10).
 */
const PUNCH = { textShadowColor: 'rgba(16,6,0,0.38)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 1 } };

/** `halo={false}` drops the halo, for dark text or text on a solid colour. */
export function T({ w = 'regular', muted, halo = true, style, ...rest }: TextProps & { w?: keyof typeof FONT; muted?: boolean; halo?: boolean }) {
  const t = useTheme();
  return <RNText {...rest} style={[{ fontFamily: FONT[w], color: muted ? t.muted : t.text }, halo && PUNCH, style]} />;
}
