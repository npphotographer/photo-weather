# Photo Weather

A weather app for photographers. For each saved location it scores every hour of the next 15 days
for the light you want (direct sun, soft light, dramatic sky or twilight), ranks the best times,
and explains each score.

Runs on Android, iOS and the web from one Expo (React Native) codebase.

## Run it

```bash
npm install
npx expo start          # then press w for web, or scan the QR code with Expo Go on Android
npm test                # unit tests for scoring, sun maths, parsing and time zones
npx tsc --noEmit        # type check
npx expo export --platform web   # static web build in dist/
```

## How it is organised

- `src/lib/providers/` – weather sources behind one `WeatherProvider` interface. Open-Meteo is
  active; `met-office.ts` is a ready slot for a Met Office Weather DataHub licence later.
- `src/lib/score.ts` – the scoring rules and the plain-English reasons behind each score.
- `src/lib/sun.ts` – sun position, golden hour and blue hour (SunCalc).
- `src/app/` – screens (Expo Router).

## Data licensing

Only properly licensed sources are used, and every one is credited on the in-app Data credits screen.

| Source | Licence | Notes |
| --- | --- | --- |
| Open-Meteo forecast API | CC BY 4.0 | Free API is non-commercial only; a paid release needs a paid plan. Credit "Weather data by Open-Meteo.com" shown under every forecast. |
| DWD ICON and ECMWF IFS models (via Open-Meteo) | CC BY 4.0 | Requested explicitly. UK Met Office models via Open-Meteo are **not** used because they are CC BY-SA. |
| Open-Meteo geocoding (GeoNames) | CC BY 4.0 | Place search. |
| SunCalc | BSD 2-Clause | Licence notice kept in node_modules and credited in app. |

Do not add a data source without checking its licence for both personal and commercial use and
adding it to the Data credits screen.
