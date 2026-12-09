import { useLocalSearchParams } from 'expo-router';

import { ForecastView } from '@/ui/forecast-view';
import { useSpotForecast } from '@/ui/use-spot-forecast';

/** The full day screen for a place picked on the welcome page. */
export default function SpotScreen() {
  const p = useLocalSearchParams<{ name: string; lat: string; lon: string }>();
  return <ForecastView {...useSpotForecast(String(p.name ?? ''), Number(p.lat), Number(p.lon))} kind="spot" />;
}
