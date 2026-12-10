import { router } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable } from 'react-native';

import { loadLocations, newId, removeLocation, upsertLocation } from '@/lib/storage';
import type { SavedLocation } from '@/lib/types';

import { HeartIcon } from './icons';
import { useTheme } from './theme';

/**
 * The heart beside a place's name on the Forecast (Neil, 2026-12-10): tap it to add the place to
 * My locations, tap again to take it off. A saved place shows a filled heart.
 */

// Bumped whenever My locations changes here, so every heart on screen re-checks.
let version = 0;
const listeners = new Set<() => void>();
const bump = () => {
  version++;
  listeners.forEach((l) => l());
};
const useVersion = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => version,
  );

/** The same spot: within about 50 m. */
export const samePlace = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) =>
  Math.abs(a.latitude - b.latitude) < 0.0005 && Math.abs(a.longitude - b.longitude) < 0.0005;

export interface HeartPlace {
  name: string;
  latitude: number;
  longitude: number;
  /** Set when the page is the saved place's own page. */
  id?: string;
}

export function SavePlaceButton({ place, color }: { place: HeartPlace; color?: string }) {
  const t = useTheme();
  const v = useVersion();
  const [saved, setSaved] = useState<SavedLocation | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    loadLocations().then((list) => {
      if (!live) return;
      setSaved(list.find((l) => (place.id ? l.id === place.id : samePlace(l, place))) ?? null);
    });
    return () => {
      live = false;
    };
  }, [place.id, place.name, place.latitude, place.longitude, v]);

  const toggle = async () => {
    if (busy || !Number.isFinite(place.latitude)) return;
    setBusy(true);
    try {
      if (saved) {
        await removeLocation(saved.id);
        // On the saved place's own page, keep showing its forecast as an unsaved place.
        if (place.id)
          router.replace({ pathname: '/spot', params: { name: place.name, lat: place.latitude, lon: place.longitude } });
      } else {
        await upsertLocation({ id: newId(), name: place.name, latitude: place.latitude, longitude: place.longitude, createdAt: Date.now() });
      }
    } finally {
      setBusy(false);
      bump();
    }
  };

  const on = !!saved;
  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? `Remove ${place.name} from My locations` : `Add ${place.name} to My locations`}
      hitSlop={10}
      style={({ pressed }) => [{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      <HeartIcon size={24} color={color ?? t.onBg} filled={on} />
    </Pressable>
  );
}
