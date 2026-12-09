import { Linking, ScrollView, StyleSheet } from 'react-native';

import { ALL_PROVIDERS } from '@/lib/providers';
import { Card } from '@/ui/coming-soon';
import { T as Text } from '@/ui/text';
import { useTheme } from '@/ui/theme';
import { PageBg } from '@/ui/page';

/** Every third-party source the app uses, with its credit line and licence. Required by the licences. */
const OTHER_SOURCES = [
  {
    name: 'Forecast models: DWD ICON and ECMWF IFS',
    credit: 'Contains modified Deutscher Wetterdienst and ECMWF forecast data',
    licence: 'CC BY 4.0',
    url: 'https://open-meteo.com/en/licence',
  },
  {
    name: 'UK postcodes and place names: Postcodes.io',
    credit:
      'Contains OS data © Crown copyright and database right; Royal Mail data © Royal Mail copyright and database right; National Statistics data © Crown copyright and database right',
    licence: 'Open Government Licence v3.0',
    url: 'https://postcodes.io/about',
  },
  {
    name: 'Place search outside the UK: Open-Meteo Geocoding (GeoNames data)',
    credit: 'Place data from GeoNames, via Open-Meteo.com',
    licence: 'CC BY 4.0',
    url: 'https://www.geonames.org/',
  },
  {
    name: 'Maps: OpenFreeMap',
    credit: 'Map tiles and Bright / Fiord styles by OpenFreeMap',
    licence: 'Free to use, no key (OpenFreeMap terms)',
    url: 'https://openfreemap.org/',
  },
  {
    name: 'Map data: OpenStreetMap',
    credit: '© OpenStreetMap contributors',
    licence: 'Open Database Licence (ODbL)',
    url: 'https://www.openstreetmap.org/copyright',
  },
  {
    name: 'Map tile schema: OpenMapTiles',
    credit: '© OpenMapTiles',
    licence: 'BSD 3-Clause (code), CC BY 4.0 (design)',
    url: 'https://openmaptiles.org/',
  },
  {
    name: 'Map display: MapLibre',
    credit: 'MapLibre GL JS and MapLibre Native',
    licence: 'BSD 3-Clause / BSD 2-Clause',
    url: 'https://maplibre.org/',
  },
  {
    name: 'Fonts: Inter',
    credit: 'Inter by Rasmus Andersson',
    licence: 'SIL Open Font License 1.1',
    url: 'https://rsms.me/inter/',
  },
  {
    name: 'Fonts: Outfit',
    credit: 'Outfit by the Outfit Project Authors',
    licence: 'SIL Open Font License 1.1',
    url: 'https://github.com/Outfitio/Outfit-Fonts',
  },
  {
    name: 'Sun position and light times: SunCalc',
    credit: 'SunCalc © Volodymyr Agafonkin',
    licence: 'BSD 2-Clause',
    url: 'https://github.com/mourner/suncalc',
  },
];

export default function CreditsScreen() {
  const t = useTheme();
  const link = (url: string) => () => Linking.openURL(url);
  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
        <Text style={{ color: t.muted, fontSize: 15, marginBottom: 12, lineHeight: 21 }}>
          This app uses only properly licensed data. Scores and advice are computed by the app from these sources.
        </Text>
        {ALL_PROVIDERS.filter((p) => p.isAvailable()).map((p) => (
          <Card key={p.id} style={styles.card}>
            <Text w="bold" style={[styles.name, { color: t.text }]}>
              {p.name}
            </Text>
            <Text style={{ color: t.accent }} onPress={link(p.attribution.url)}>
              {p.attribution.text}
            </Text>
            <Text style={{ color: t.muted }} onPress={link(p.licence.url)}>
              Licence: {p.licence.name}
            </Text>
          </Card>
        ))}
        {OTHER_SOURCES.map((s) => (
          <Card key={s.name} style={styles.card}>
            <Text w="bold" style={[styles.name, { color: t.text }]}>
              {s.name}
            </Text>
            <Text style={{ color: t.accent }} onPress={link(s.url)}>
              {s.credit}
            </Text>
            <Text style={{ color: t.muted }}>Licence: {s.licence}</Text>
          </Card>
        ))}
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  name: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  card: { marginBottom: 10, gap: 2 },
});
