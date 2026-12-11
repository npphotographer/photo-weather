import { Animated, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The KOSEN wordmark (Neil, 2026-12-10): Josefin Sans ExtraLight capitals, widely spaced, with a
 * smaller O and a macron over it (Kōsen, 光線, "a ray of light"). The macron's top edge lines up
 * with the top of the K and S. Josefin Sans is under the SIL Open Font Licence, loaded from
 * @expo-google-fonts/josefin-sans.
 *
 * Josefin Sans has ascent 0.75 and descent 0.25 of the size, so with lineHeight equal to the size
 * the baseline sits 0.75 down the line box and the capitals start 0.044 below its top.
 */
export const WORDMARK_FONT = 'JosefinSans_200ExtraLight';

/** The small O, as a share of the other letters. */
export const SMALL_O = 0.68;
const O_ADVANCE = 0.864;
const CAP_TOP = 0.044;
const BASELINE = 0.75;
const TRACK = 0.16;
const MACRON = 0.028;

const INK = '#fff7ef';

/** Advance widths of K, S, E, N (Josefin Sans, share of the size). */
const ADVANCE = { K: 0.648, S: 0.566, E: 0.635, N: 0.817 };
/** Space before the K's stem and after the N's last stroke, as a share of the size. */
export const WORDMARK_INSET = 0.116;
/** Width of the finished mark (small O) at this size. */
export function wordmarkWidth(size: number) {
  return size * (ADVANCE.K + O_ADVANCE * SMALL_O + ADVANCE.S + ADVANCE.E + ADVANCE.N + 4 * TRACK);
}

type Anim = Animated.Value;

/**
 * Pass animation values to play the opening (letters fading in, the macron dropping, the O
 * shrinking); leave them out for the finished mark.
 */
export function Wordmark({
  size,
  color = INK,
  letters,
  oShrink,
  macron,
  style,
}: {
  size: number;
  color?: string;
  /** Five values, 0 (hidden) to 1 (shown), for K O S E N. */
  letters?: Anim[];
  /** 0 = the O at full size, 1 = small. */
  oShrink?: Anim;
  /** 0 = the macron high above and hidden, 1 = in place. */
  macron?: Anim;
  style?: StyleProp<ViewStyle>;
}) {
  const small = size * SMALL_O;
  const shrink = oShrink ?? 1;
  const drop = macron ?? 1;
  const text = {
    fontFamily: WORDMARK_FONT,
    fontSize: size,
    lineHeight: size,
    color,
    includeFontPadding: false,
    ...(Platform.OS === 'web' ? ({ userSelect: 'none' } as object) : {}),
  };
  const letter = (ch: string, i: number) => {
    const v = letters?.[i];
    return (
      <Animated.Text
        key={ch}
        style={[
          text,
          v && {
            opacity: v,
            transform: [{ translateY: interp(v, [size * 0.08, 0]) }],
          },
        ]}>
        {ch}
      </Animated.Text>
    );
  };
  // The O box narrows from the full O to the small one while the letter scales down about its
  // baseline, so the word closes up around it.
  const oWidth = interp(shrink, [O_ADVANCE * size, O_ADVANCE * small]);
  const oScale = interp(shrink, [1 / SMALL_O, 1]);
  const v = letters?.[1];
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="Kosen"
      style={[{ flexDirection: 'row', alignItems: 'flex-end', height: size, gap: TRACK * size }, style]}>
      {letter('K', 0)}
      <Animated.View style={{ width: oWidth, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.Text
          style={[
            text,
            {
              fontSize: small,
              lineHeight: small,
              // Lift the small O so its baseline sits on the others' baseline.
              marginBottom: (1 - BASELINE) * (size - small),
              transformOrigin: ['50%', `${BASELINE * 100}%`, 0],
              transform: [{ scale: oScale }],
            },
            v && { opacity: v },
          ]}>
          O
        </Animated.Text>
        <Animated.View
          style={[
            styles.macron,
            {
              top: CAP_TOP * size,
              height: Math.max(1, MACRON * size),
              backgroundColor: color,
              opacity: macron ? interp(drop, [0, 1], [0, 0.4, 1]) : 1,
              transform: [{ translateY: interp(drop, [-size * 2.2, 0]) }],
            },
          ]}
        />
      </Animated.View>
      {letter('S', 2)}
      {letter('E', 3)}
      {letter('N', 4)}
    </View>
  );
}

function interp(v: Anim | number, out: number[], opacityStops?: number[]) {
  if (typeof v === 'number') {
    const stops = opacityStops ?? out;
    return stops[0] + (stops[stops.length - 1] - stops[0]) * v;
  }
  if (opacityStops) return v.interpolate({ inputRange: [0, 0.4, 1], outputRange: opacityStops });
  return v.interpolate({ inputRange: [0, 1], outputRange: out });
}

const styles = StyleSheet.create({
  macron: { position: 'absolute', left: '12%', right: '12%', borderRadius: 1 },
});
