import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

import type { Band, DroneLevel } from '@/lib/score';

/**
 * Both themes sit on a glow with glass panels floating in front (Neil, 2026-12-10, replacing the
 * apricot and midnight-blue themes): day = a lifted warm glow, night = the same dusky sky with a
 * cool blue glow. Panels are thin glass (a faint white tint and a hairline edge), squared-off
 * corners. `dark` still means the night theme (it picks the night map styles).
 */
const day = {
  dark: false,
  bg: '#4a2c1e',
  glow: 'warm' as 'warm' | 'cool',
  /** The day glow is lifted so it reads as daytime; night keeps the dusky base. */
  lifted: true,
  onBg: '#fff7ef',
  card: 'rgba(255,255,255,0.075)',
  cardSolid: '#3e2519',
  text: '#fff7ef',
  muted: 'rgba(255,240,228,0.72)',
  border: 'rgba(255,255,255,0.22)',
  accent: '#f6b46a',
  /** Text and icons on the accent colour. */
  onAccent: '#24140a',
  /** Text fields and unselected controls. */
  field: 'rgba(255,255,255,0.07)',
  dayBar: '#f6e3c8',
  nightBar: '#26324a',
  /** Tiles inside an open hour. */
  tile: 'rgba(255,255,255,0.045)',
  /** Hours already gone on the hour bars. */
  pastBar: 'rgba(255,255,255,0.14)',
};

const night: typeof day = {
  dark: true,
  bg: '#22181f',
  glow: 'cool',
  lifted: false,
  onBg: '#f3f4fb',
  card: 'rgba(255,255,255,0.07)',
  cardSolid: '#1f1820',
  text: '#f3f4fb',
  muted: 'rgba(226,230,245,0.72)',
  border: 'rgba(255,255,255,0.20)',
  accent: '#a9c3ff',
  onAccent: '#10162a',
  field: 'rgba(255,255,255,0.07)',
  dayBar: '#2c3f66',
  nightBar: '#22304e',
  tile: 'rgba(255,255,255,0.045)',
  pastBar: 'rgba(255,255,255,0.12)',
};

/** Corner sizes: squared off (Neil, 2026-12-10). */
export const RADIUS = { card: 8, tile: 6, pill: 5 } as const;

/** A glass panel: faint tint, hairline edge, soft shadow under it. */
export function glass(t: Theme, extra?: object) {
  return {
    backgroundColor: t.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: t.border,
    borderRadius: RADIUS.card,
    ...SHADOW,
    ...extra,
  };
}
const SHADOW = Platform.select({
  web: { boxShadow: '0 22px 44px -22px rgba(8,4,0,0.45)' } as object,
  default: {},
});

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
