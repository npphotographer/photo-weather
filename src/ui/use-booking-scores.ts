import { useEffect, useState } from 'react';

import type { Booking } from '@/lib/bookings';
import { weatherFor, type BookingWeather } from '@/lib/booking-weather';
import { getForecast } from '@/lib/forecast';
import type { Place } from '@/lib/geocode';
import { locateAddress } from '@/lib/locate';
import type { Forecast } from '@/lib/types';

export type { BookingWeather };

/** Rounded so shoots at the same site share one forecast. */
const placeId = (p: Place) => `bk:${p.latitude.toFixed(2)},${p.longitude.toFixed(2)}`;

/** Finds each booking's place and forecast, and scores the hour the shoot starts. */
export function useBookingWeather(bookings: Booking[]): { weather: Record<string, BookingWeather>; reload: () => void } {
  const [weather, setWeather] = useState<Record<string, BookingWeather>>({});
  const [nonce, setNonce] = useState(0);
  const sig = bookings.map((b) => `${b.id}|${b.location}|${b.start}|${b.date ?? ''}`).join('\n');

  useEffect(() => {
    let live = true;
    const put = (id: string, w: BookingWeather) => live && setWeather((old) => ({ ...old, [id]: w }));
    const forecasts = new Map<string, Promise<Forecast>>();
    (async () => {
      for (const b of bookings) {
        const place = await locateAddress(b.location).catch(() => null);
        if (!live) return;
        if (!place) {
          put(b.id, { status: 'noplace' });
          continue;
        }
        const id = placeId(place);
        if (!forecasts.has(id)) {
          forecasts.set(
            id,
            getForecast({ id, name: place.name, latitude: place.latitude, longitude: place.longitude, createdAt: 0 }, { force: nonce > 0 }).then(
              (r) => r.forecast,
            ),
          );
        }
        forecasts
          .get(id)!
          .then((f) => put(b.id, weatherFor(b, place, f)))
          .catch((e) => put(b.id, { status: 'error', message: (e as Error).message }));
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, nonce]);

  return { weather, reload: () => setNonce((n) => n + 1) };
}
