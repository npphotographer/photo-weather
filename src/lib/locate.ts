import AsyncStorage from '@react-native-async-storage/async-storage';

import { addressQueries, findPostcode } from './bookings';
import { searchPlaces, type Place } from './geocode';

const PREFIX = 'pw.address.v1.';

/**
 * Where a calendar event's location is: a UK postcode if it has one (most precise), otherwise
 * the town or place name found in the address. Results are kept so each address is looked up once.
 */
export async function locateAddress(text: string): Promise<Place | null> {
  const key = PREFIX + text.trim().toLowerCase();
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) return JSON.parse(cached) as Place;
  } catch {
    // Look it up again.
  }
  const postcode = findPostcode(text);
  const queries = [...(postcode ? [postcode] : []), ...addressQueries(text)];
  for (const q of queries) {
    const [hit] = await searchPlaces(q, undefined, 1).catch(() => [] as Place[]);
    if (hit) {
      await AsyncStorage.setItem(key, JSON.stringify(hit)).catch(() => {});
      return hit;
    }
  }
  return null;
}
