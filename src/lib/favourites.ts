import type { SavedLocation } from './types';

/** Up to three places can be favourites; they stay at the top of My places (Neil, 2026-12-09). */
export const MAX_FAVOURITES = 3;

/** Favourites first, each group keeping its own order. */
export function favouritesFirst(list: SavedLocation[]): SavedLocation[] {
  return [...list.filter((p) => p.favourite), ...list.filter((p) => !p.favourite)];
}

/**
 * Turns a place's heart on or off. A new favourite joins the end of the favourites; one that's
 * turned off goes to the top of the rest. `full` is true (and nothing changes) when three places
 * are already favourites.
 */
export function toggleFavourite(list: SavedLocation[], id: string): { list: SavedLocation[]; full: boolean } {
  const place = list.find((p) => p.id === id);
  if (!place) return { list, full: false };
  const favs = list.filter((p) => p.favourite && p.id !== id);
  const rest = list.filter((p) => !p.favourite && p.id !== id);
  if (place.favourite) return { list: [...favs, { ...place, favourite: false }, ...rest], full: false };
  if (favs.length >= MAX_FAVOURITES) return { list, full: true };
  return { list: [...favs, { ...place, favourite: true }, ...rest], full: false };
}
