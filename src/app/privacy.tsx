import { ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/ui/coming-soon';
import { T } from '@/ui/text';
import { useTheme } from '@/ui/theme';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Stored on your device only',
    body: 'My places, your theme and units, the last forecasts (so the app opens quickly) and your last known position. Nothing is stored on our servers and there is no account.',
  },
  {
    title: 'Your location',
    body: 'Used only to show the forecast where you are, and only while the app is open. You can turn it off in your phone or browser settings; the app then uses your last known position.',
  },
  {
    title: 'What is sent, and to whom',
    body: 'To get forecasts, the position of a place (never your name or any ID) is sent to Open-Meteo. Place searches and positions for UK place names go to Postcodes.io; other place searches go to Open-Meteo. Maps are loaded from OpenFreeMap. These services see your internet address, as every website does.',
  },
  {
    title: 'No tracking',
    body: 'No adverts, no analytics and no tracking. Calendar connection and weather alerts will come in later updates, and this page will say exactly what they use before you turn them on.',
  },
];

export default function PrivacyScreen() {
  const t = useTheme();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: t.bg }} contentContainerStyle={styles.page}>
      {SECTIONS.map((s) => (
        <Card key={s.title} style={styles.card}>
          <T w="bold" style={{ fontSize: 16 }}>
            {s.title}
          </T>
          <T style={{ fontSize: 14, lineHeight: 20 }}>{s.body}</T>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { marginBottom: 10, gap: 4 },
});
