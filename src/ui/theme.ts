import { useColorScheme } from 'react-native';

const light = {
  bg: '#F4F2EE',
  card: '#FFFFFF',
  ink: '#16181D',
  muted: '#5E6470',
  line: '#E2DFD8',
  accent: '#D9822B',
  accentInk: '#FFFFFF',
  good: '#2F8F5B',
  ok: '#C99A1E',
  poor: '#C2453D',
  none: '#A3A7AE',
  low: '#6B7280',
  mid: '#9CA3AF',
  high: '#C7CDD6',
};

const dark: typeof light = {
  bg: '#0F1115',
  card: '#181B21',
  ink: '#F2F0EC',
  muted: '#A0A6B1',
  line: '#2A2F38',
  accent: '#F0A04B',
  accentInk: '#16181D',
  good: '#4CC08A',
  ok: '#E6BD47',
  poor: '#EF6A61',
  none: '#5B616B',
  low: '#9AA3B2',
  mid: '#6F7887',
  high: '#4A5260',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export function scoreColour(t: Theme, score: number | null): string {
  if (score === null) return t.none;
  if (score >= 6.5) return t.good;
  if (score >= 4) return t.ok;
  return t.poor;
}

export function scoreWord(score: number | null): string {
  if (score === null) return 'Not possible';
  if (score >= 8) return 'Excellent';
  if (score >= 6.5) return 'Good';
  if (score >= 4) return 'Fair';
  return 'Poor';
}
