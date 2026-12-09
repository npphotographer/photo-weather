import { useLocalSearchParams } from 'expo-router';

import { ForecastView } from '@/ui/forecast-view';
import { usePlaceForecast } from '@/ui/use-place-forecast';

/** The full day screen for a place from My places. */
export default function PlaceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ForecastView {...usePlaceForecast(String(id))} kind="saved" />;
}
