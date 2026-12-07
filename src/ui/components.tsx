import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { activeProvider } from '@/lib/providers';
import { scoreColour, useTheme } from './theme';

export function ScoreBadge({ score, size = 44 }: { score: number | null; size?: number }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: scoreColour(t, score),
        alignItems: 'center',
        justifyContent: 'center',
      }}
      accessibilityLabel={score === null ? 'Not possible' : `Score ${score} out of 10`}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>
        {score === null ? '–' : score.toFixed(score >= 10 ? 0 : 1)}
      </Text>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.card, borderColor: t.line }, style]}>{children}</View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
}) {
  const t = useTheme();
  const bg = kind === 'primary' ? t.accent : 'transparent';
  const fg = kind === 'primary' ? t.accentInk : kind === 'danger' ? t.poor : t.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'primary' ? bg : t.line, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
      ]}>
      <Text style={{ color: fg, fontWeight: '600', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: selected ? t.accent : t.line, backgroundColor: selected ? t.accent : 'transparent' },
      ]}>
      <Text style={{ color: selected ? t.accentInk : t.ink, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Credit line required by the data licence, shown under any forecast. */
export function Attribution() {
  const t = useTheme();
  const p = activeProvider();
  return (
    <Link href="/credits" style={{ color: t.muted, fontSize: 13, textAlign: 'center', paddingVertical: 16 }}>
      {p.attribution.text} · Data credits
    </Link>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const t = useTheme();
  return <Text style={{ color: t.ink, fontSize: 20, fontWeight: '700', marginTop: 24, marginBottom: 8 }}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10 },
  button: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, marginRight: 8, marginBottom: 8 },
});
