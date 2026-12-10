import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, StyleSheet } from 'react-native';
import * as SunCalc from 'suncalc';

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
  /** Smoked glass: a faint dark tint keeps white text crisp over the bright glow (Neil, 2026-12-10). */
  card: 'rgba(42,20,8,0.16)',
  cardSolid: '#3e2519',
  text: '#fff7ef',
  muted: 'rgba(255,240,228,0.84)',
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
  muted: 'rgba(226,230,245,0.8)',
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
const PLACE_KEY = 'pw.sunplace.v1';

export type ThemeChoice = 'auto' | 'day' | 'night';

interface ThemeState {
  t: Theme;
  choice: ThemeChoice;
  toggle: () => void;
  setChoice: (c: ThemeChoice) => void;
  setSunPlace: (lat: number, lon: number) => void;
}

const Ctx = createContext<ThemeState>({ t: day, choice: 'auto', toggle: () => {}, setChoice: () => {}, setSunPlace: () => {} });

/** Middle of Great Britain, used until a forecast has been opened. */
const FALLBACK = { lat: 53.5, lon: -1.5 };

/** True from sunset to sunrise at the place (the sun's upper edge below the horizon). */
export function isAfterSunset(at: Date, lat: number, lon: number): boolean {
  return SunCalc.getPosition(at, lat, lon).altitude * (180 / Math.PI) < -0.833;
}

/**
 * One day/night theme for every screen. "Auto" (the default) follows the sun at the place last
 * forecast: night look from sunset to sunrise (Neil, 2026-12-10). Picking Day or Night in Settings,
 * or the header button, fixes it until Auto is picked again.
 */
export function ThemeRoot({ children }: { children: ReactNode }) {
  const [choice, setChoiceState] = useState<ThemeChoice>('auto');
  const [place, setPlace] = useState(FALLBACK);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === 'day' || v === 'night' || v === 'auto') setChoiceState(v);
    });
    AsyncStorage.getItem(PLACE_KEY).then((v) => {
      try {
        const p = v ? JSON.parse(v) : null;
        if (p && typeof p.lat === 'number' && typeof p.lon === 'number') setPlace(p);
      } catch {}
    });
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const autoNight = isAfterSunset(new Date(now), place.lat, place.lon);
  const isNight = choice === 'auto' ? autoNight : choice === 'night';
  const setChoice = (c: ThemeChoice) => {
    setChoiceState(c);
    AsyncStorage.setItem(KEY, c);
  };
  const toggle = () => setChoice(isNight ? 'day' : 'night');
  const setSunPlace = useCallback((lat: number, lon: number) => {
    setPlace((p) => (Math.abs(p.lat - lat) < 0.01 && Math.abs(p.lon - lon) < 0.01 ? p : { lat, lon }));
    AsyncStorage.setItem(PLACE_KEY, JSON.stringify({ lat, lon }));
  }, []);
  return (
    <Ctx.Provider value={{ t: isNight ? night : day, choice, toggle, setChoice, setSunPlace }}>{children}</Ctx.Provider>
  );
}

export function useTheme(): Theme {
  return useContext(Ctx).t;
}

export function useThemeToggle(): () => void {
  return useContext(Ctx).toggle;
}

/** The Auto / Day / Night choice in Settings. */
export function useThemeChoice(): [ThemeChoice, (c: ThemeChoice) => void] {
  const c = useContext(Ctx);
  return [c.choice, c.setChoice];
}

/** The forecast tells the theme where the sun is, so Auto follows that place's sunset. */
export function useSunPlace(): (lat: number, lon: number) => void {
  return useContext(Ctx).setSunPlace;
}
