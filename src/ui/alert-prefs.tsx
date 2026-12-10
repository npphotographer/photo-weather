import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { Switch, View } from 'react-native';

import { T } from './text';
import { useTheme } from './theme';

/**
 * Weather alerts before each booked shoot: 72, 48 and 24 hours (Neil, 2026-12-09: on/off for each,
 * and a 72-hour alert added; wording Neil 2026-12-10). The choices are saved now; the alerts themselves are sent once the
 * alerts service is built (stage 6).
 */
export const ALERTS = [
  { id: 'h72', label: '72 hours before', sub: 'An early heads-up that still allows time to rearrange shoots with your client' },
  { id: 'h48', label: '48 hours before', sub: "The shoot happens in a couple of days, let's check the weather" },
  { id: 'h24', label: '24 hours before', sub: 'One last check! Are we go / no go?!' },
] as const;

export type AlertId = (typeof ALERTS)[number]['id'];
type Prefs = Record<AlertId, boolean>;

const KEY = 'pw.alerts.v1';
let prefs: Prefs = { h72: false, h48: false, h24: false };
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load() {
  if (loaded) return;
  loaded = true;
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      if (!raw) return;
      prefs = { ...prefs, ...(JSON.parse(raw) as Partial<Prefs>) };
      emit();
    })
    .catch(() => {});
}

export function setAlert(id: AlertId, on: boolean) {
  prefs = { ...prefs, [id]: on };
  emit();
  AsyncStorage.setItem(KEY, JSON.stringify(prefs)).catch(() => {});
}

export function useAlertPrefs(): Prefs {
  useEffect(load, []);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => prefs,
    () => prefs,
  );
}

/** The three alert switches, each with a one-line explanation. */
export function AlertToggles() {
  const t = useTheme();
  const p = useAlertPrefs();
  return (
    <View style={{ gap: 4 }}>
      {ALERTS.map((a) => (
        <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="semibold" style={{ fontSize: 14 }}>
              {a.label}
            </T>
            <T muted style={{ fontSize: 12, lineHeight: 16 }}>
              {a.sub}
            </T>
          </View>
          <Switch
            value={p[a.id]}
            onValueChange={(v) => setAlert(a.id, v)}
            accessibilityLabel={`Alert ${a.label}`}
            trackColor={{ false: t.dark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.18)', true: t.accent }}
            thumbColor="#ffffff"
            {...({ activeThumbColor: '#ffffff' } as object)}
          />
        </View>
      ))}
    </View>
  );
}
