import type { Href } from 'expo-router';
import { useSyncExternalStore } from 'react';

/**
 * The place whose forecast was opened last, for the browser's fixed header (Neil, 2026-12-09:
 * "current location, left aligned"). Tapping it goes back to that forecast.
 */
export interface CurrentPlace {
  name: string;
  href: Href;
  latitude: number;
  longitude: number;
  /** The saved place's id, on its own page. */
  id?: string;
}

let current: CurrentPlace | null = null;
const listeners = new Set<() => void>();

export function setCurrentPlace(p: CurrentPlace | null) {
  if (JSON.stringify(current) === JSON.stringify(p)) return;
  current = p;
  listeners.forEach((l) => l());
}

export function useCurrentPlace(): CurrentPlace | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
