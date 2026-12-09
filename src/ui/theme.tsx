import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import type { Band, DroneLevel } from '@/lib/score';

/** Colours from the approved day and night mock-ups (2026-12-08). */
const day = {
  dark: false,
  bg: '#dfe2e6',
  onBg: '#1c2430',
  card: 'rgba(255,255,255,0.55)',
  cardSolid: '#f1f3f5',
  text: '#1c2430',
  muted: '#4f5966',
  border: 'rgba(0,0,0,0.08)',
  accent: '#0f857d',
  dayBar: '#c4d3e4',
  nightBar: '#26324a',
};

const night: typeof day = {
  dark: true,
  bg: '#1e2023',
  onBg: '#eef0f2',
  card: 'rgba(0,0,0,0.38)',
  cardSolid: '#141518',
  text: '#eef0f2',
  muted: '#a9b0b9',
  border: 'rgba(255,255,255,0.09)',
  accent: '#3cc7bd',
  dayBar: '#3a4a5e',
  nightBar: '#26324a',
};

export type Theme = typeof day;

/** Widest a page grows in a browser (Neil asked for the web version to fill more of the screen, 2026-12-09). */
export const PAGE_MAX_WIDTH = 900;

/** Shared colours that don't change with the theme. */
export const C = {
  golden: '#e9a23b',
  blue: '#5a78bd',
  rain: '#4d8fd6',
  sun: '#e9a23b',
};

const BAND: Record<Band, { bg: string; fg: string }> = {
  good: { bg: '#1e8a46', fg: '#ffffff' },
  fair: { bg: '#f0b429', fg: '#1c2430' },
  poor: { bg: '#c8352e', fg: '#ffffff' },
};
export const bandColours = (b: Band) => BAND[b];

const DRONE: Record<DroneLevel, { bg: string; fg: string }> = {
  green: BAND.good,
  orange: { bg: '#e07b24', fg: '#ffffff' },
  red: BAND.poor,
};
export const droneColours = (l: DroneLevel) => DRONE[l];

const KEY = 'pw.theme.v1';

interface ThemeState {
  t: Theme;
  toggle: () => void;
  setNight: (night: boolean) => void;
}

const Ctx = createContext<ThemeState>({ t: day, toggle: () => {}, setNight: () => {} });

/** One day/night theme for every screen. Starts from the phone's setting; the toggle is remembered. */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState<'day' | 'night' | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === 'day' || v === 'night') setChoice(v);
    });
  }, []);
  const isNight = choice ? choice === 'night' : system === 'dark';
  const setNight = (n: boolean) => {
    const next = n ? 'night' : 'day';
    setChoice(next);
    AsyncStorage.setItem(KEY, next);
  };
  const toggle = () => setNight(!isNight);
  return <Ctx.Provider value={{ t: isNight ? night : day, toggle, setNight }}>{children}</Ctx.Provider>;
}

export function useTheme(): Theme {
  return useContext(Ctx).t;
}

export function useThemeToggle(): () => void {
  return useContext(Ctx).toggle;
}

/** Sets the theme directly (the Day / Night choice in Settings). */
export function useSetNight(): (night: boolean) => void {
  return useContext(Ctx).setNight;
}
