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

/** The app name on the welcome page. */
export const TITLE_FONT = 'Outfit_600SemiBold';

export function T({ w = 'regular', muted, style, ...rest }: TextProps & { w?: keyof typeof FONT; muted?: boolean }) {
  const t = useTheme();
  return <RNText {...rest} style={[{ fontFamily: FONT[w], color: muted ? t.muted : t.text }, style]} />;
}
