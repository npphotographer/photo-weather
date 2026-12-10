import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * The warm (day) or cool (night) glow behind every screen (Neil, 2026-12-10): no sun disc, just
 * soft light spilling across a dusky sky, with darker edges so the glass panels seem to float in
 * front of it. Still on every screen except the welcome page, which moves it gently.
 */
export type GlowTone = 'warm' | 'cool';

const BASE = {
  /** The welcome page and the night theme. */
  dusky: ['#1d1622', '#33201f', '#4a2918', '#2e190f'],
  /** The day theme: lifted, so it reads as daytime. */
  lifted: ['#3a2c33', '#5a3628', '#7a4424', '#4a2815'],
};

const BLOOM: Record<GlowTone, { main: string; edge: string; low: string; top: string }> = {
  warm: { main: '#ffb062', edge: '#ff9650', low: '#e27060', top: '#8076ba' },
  cool: { main: '#5480e8', edge: '#4668d2', low: '#6256be', top: '#8076ba' },
};

export function GlowBackdrop({
  width,
  height,
  tone,
  lifted = false,
  id = 'glow',
}: {
  width: number;
  height: number;
  tone: GlowTone;
  lifted?: boolean;
  /** Unique prefix for the SVG gradients when two glows share a page. */
  id?: string;
}) {
  const base = BASE[lifted ? 'lifted' : 'dusky'];
  const b = BLOOM[tone];
  const strength = lifted ? 0.85 : 0.8;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height }]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={`${id}-base`} x1="0.45" y1="0" x2="0.55" y2="1">
            {base.map((c, i) => (
              <Stop key={c} offset={[0, 0.4, 0.75, 1][i]} stopColor={c} />
            ))}
          </LinearGradient>
          <RadialGradient id={`${id}-main`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={b.main} stopOpacity={strength} />
            <Stop offset="0.5" stopColor={b.edge} stopOpacity={0.3} />
            <Stop offset="1" stopColor={b.edge} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}-low`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={b.low} stopOpacity={0.42} />
            <Stop offset="1" stopColor={b.low} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}-top`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={b.top} stopOpacity={0.3} />
            <Stop offset="1" stopColor={b.top} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={`${id}-vignette`} cx="50%" cy="40%" r="75%">
            <Stop offset="0.6" stopColor="#080300" stopOpacity={0} />
            <Stop offset="1" stopColor="#080300" stopOpacity={0.45} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}-base)`} />
        <Ellipse cx={width * 0.65} cy={height * 0.49} rx={width * 0.75} ry={height * 0.42} fill={`url(#${id}-main)`} />
        <Ellipse cx={width * 0.15} cy={height * 0.72} rx={width * 0.6} ry={height * 0.35} fill={`url(#${id}-low)`} />
        <Ellipse cx={width * 0.2} cy={height * 0.05} rx={width * 0.55} ry={height * 0.3} fill={`url(#${id}-top)`} />
        <Rect width={width} height={height} fill={`url(#${id}-vignette)`} />
      </Svg>
    </View>
  );
}
