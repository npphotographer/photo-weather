import { Linking, ScrollView, StyleSheet, Text } from 'react-native';

import { ALL_PROVIDERS } from '@/lib/providers';
import { Card } from '@/ui/components';
import { useTheme } from '@/ui/theme';

/** Every third-party source the app uses, with its credit line and licence. Required by the licences. */
const OTHER_SOURCES = [
  {
    name: 'Place search: Open-Meteo Geocoding (GeoNames data)',
    credit: 'Place data from GeoNames, via Open-Meteo.com',
    licence: 'CC BY 4.0',
    url: 'https://www.geonames.org/',
  },
  {
    name: 'Forecast models: DWD ICON and ECMWF IFS',
    credit: 'Contains modified Deutscher Wetterdienst and ECMWF forecast data',
    licence: 'CC BY 4.0',
    url: 'https://open-meteo.com/en/licence',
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
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.page}>
      <Text style={{ color: t.muted, fontSize: 15, marginBottom: 12 }}>
        This app uses only properly licensed data. Scores and advice are computed by the app from these sources.
      </Text>
      {ALL_PROVIDERS.filter((p) => p.isAvailable()).map((p) => (
        <Card key={p.id}>
          <Text style={[styles.name, { color: t.ink }]}>{p.name}</Text>
          <Text style={{ color: t.accent }} onPress={link(p.attribution.url)}>
            {p.attribution.text}
          </Text>
          <Text style={{ color: t.muted }} onPress={link(p.licence.url)}>
            Licence: {p.licence.name}
          </Text>
        </Card>
      ))}
      {OTHER_SOURCES.map((s) => (
        <Card key={s.name}>
          <Text style={[styles.name, { color: t.ink }]}>{s.name}</Text>
          <Text style={{ color: t.accent }} onPress={link(s.url)}>
            {s.credit}
          </Text>
          <Text style={{ color: t.muted }}>Licence: {s.licence}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  name: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
});
