import { Text as RNText, type TextProps } from 'react-native';

import { useTheme } from './theme';

/** Inter everywhere (Neil's choice). Each weight is its own font file on phones. */
export const FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/** The app name on the welcome page only (Neil, 2026-12-09); everything else stays Inter. */
export const TITLE_FONT = 'Outfit_600SemiBold';

export function T({ w = 'regular', muted, style, ...rest }: TextProps & { w?: keyof typeof FONT; muted?: boolean }) {
  const t = useTheme();
  return <RNText {...rest} style={[{ fontFamily: FONT[w], color: muted ? t.muted : t.text }, style]} />;
}
