import { ForecastView } from '@/ui/forecast-view';
import { useHereForecast } from '@/ui/use-here-forecast';

/** Forecast tab: opens at the current location. */
export default function ForecastScreen() {
  return <ForecastView {...useHereForecast()} kind="here" />;
}
