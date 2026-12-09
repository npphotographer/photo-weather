import { Redirect } from 'expo-router';

import { welcomeSeen } from '@/lib/welcome';
import { ForecastView } from '@/ui/forecast-view';
import { useHereForecast } from '@/ui/use-here-forecast';

/** Forecast tab: opens at the current location, after the welcome page on each launch. */
export default function ForecastScreen() {
  if (!welcomeSeen()) return <Redirect href="/welcome" />;
  return <Here />;
}

function Here() {
  return <ForecastView {...useHereForecast()} kind="here" />;
}
