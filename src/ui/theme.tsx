import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import type { Band, DroneLevel } from '@/lib/score';

/**
 * Day = warm apricot ("we want the sunshine"), night = midnight blue: both chosen by Neil on
 * 2026-12-09, replacing the grey day and charcoal night of the first mock-ups. Neil (2026-12-09,
 * later): the day background should sit closer to the welcome page's slate-to-orange sky, so it
 * is a soft gradient from a pale warm slate at the top to apricot orange at the bottom.
 */
const day = {
  dark: false,
  bg: '#e2c6ab',
  /** Top-to-bottom page background (drawn by PageBg); null = plain `bg`. */
  gradient: ['#d2c9c3', '#e3c6aa', '#ecb27c'] as readonly string[] | null,
  onBg: '#2b1c10',
  card: 'rgba(255,250,244,0.62)',
  cardSolid: '#f8eadb',
  text: '#2b1c10',
  muted: '#5e4634',
  border: 'rgba(60,30,10,0.12)',
  accent: '#0b6f75',
  dayBar: '#f6e3c8',
  nightBar: '#26324a',
  /** Tiles inside an open hour. */
  tile: 'rgba(255,255,255,0.55)',
  /** Hours already gone on the hour bars. */
  pastBar: 'rgba(120,100,80,0.28)',
};

const night: typeof day = {
  dark: true,
  bg: '#0f1a33',
  gradient: null,
  onBg: '#eaf0fa',
  card: 'rgba(3,8,22,0.45)',
  cardSolid: '#0a1326',
  text: '#eaf0fa',
  muted: '#a7b4cc',
  border: 'rgba(255,255,255,0.10)',
  accent: '#3cc7bd',
  dayBar: '#2c3f66',
  nightBar: '#22304e',
  tile: 'rgba(255,255,255,0.07)',
  pastBar: 'rgba(167,180,204,0.22)',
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
  green: { bg: '#1e8a46', fg: '#ffffff' },
  amber: { bg: '#f0b429', fg: '#1c2430' },
  red: { bg: '#c8352e', fg: '#ffffff' },
};
export const bandColours = (b: Band) => BAND[b];

const DRONE: Record<DroneLevel, { bg: string; fg: string }> = {
  green: BAND.green,
  orange: { bg: '#e07b24', fg: '#ffffff' },
  red: BAND.red,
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
