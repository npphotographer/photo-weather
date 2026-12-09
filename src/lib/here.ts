import * as Location from 'expo-location';
import { Platform } from 'react-native';

/**
 * The phone's (or browser's) current position and a short place name for it.
 *
 * Names: UK positions use Postcodes.io (open source; data from Ordnance Survey,
 * Royal Mail and ONS under the Open Government Licence, commercial use allowed
 * with credit). Elsewhere, phones use their own built-in place lookup; the web
 * version just says "Current location".
 */
export interface Here {
  latitude: number;
  longitude: number;
  name: string;
}

export class LocationOffError extends Error {}

export async function currentPosition(): Promise<{ latitude: number; longitude: number }> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new LocationOffError('Location permission not given');
  const last = Platform.OS === 'web' ? null : await Location.getLastKnownPositionAsync({ maxAge: 15 * 60_000 });
  const pos = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
  return { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
}

interface PostcodeResult {
  postcode: string;
  outcode: string;
  admin_ward: string | null;
  admin_district: string | null;
  parish: string | null;
}

/** Short name for a UK position, from the nearest postcode. Null outside the UK or on failure. */
export async function ukPlaceName(latitude: number, longitude: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.postcodes.io/postcodes?lon=${longitude.toFixed(5)}&lat=${latitude.toFixed(5)}&limit=1&radius=2000`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result: PostcodeResult[] | null };
    const r = json.result?.[0];
    if (!r) return null;
    const parish = r.parish && !/unparished/i.test(r.parish) ? r.parish : null;
    return parish ?? r.admin_ward ?? r.admin_district ?? r.outcode;
  } catch {
    return null;
  }
}

export async function placeName(latitude: number, longitude: number): Promise<string> {
  const uk = await ukPlaceName(latitude, longitude);
  if (uk) return uk;
  if (Platform.OS !== 'web') {
    try {
      const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const name = a?.city ?? a?.subregion ?? a?.district ?? a?.region;
      if (name) return name;
    } catch {
      // fall through
    }
  }
  return 'Current location';
}

/** A name for a pin dropped on the map: nearest UK place, the phone's own lookup, or the coordinates. */
export async function pinName(latitude: number, longitude: number): Promise<string> {
  const uk = await ukPlaceName(latitude, longitude);
  if (uk) return uk;
  if (Platform.OS !== 'web') {
    try {
      const [a] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const name = a?.city ?? a?.subregion ?? a?.district ?? a?.region;
      if (name) return name;
    } catch {
      // fall through
    }
  }
  return `Pin ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
}
