import { ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/ui/coming-soon';
import { T } from '@/ui/text';
import { useTheme } from '@/ui/theme';
import { PageBg } from '@/ui/page';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Stored on your device only',
    body: 'My locations, your theme and units, the last forecasts (so the app opens quickly) and your last known position. Nothing is stored on our servers and there is no account.',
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
    title: 'Your calendar (only if you connect it)',
    body: "With a calendar link, the app downloads your calendar straight from Google (or whoever holds it) to your phone. The link is kept on your device only, like a password, and is never sent anywhere else. With Google sign-in, the app asks Google for read-only access to your list of calendars and their events. Either way it never changes, adds or deletes anything, and the calendars you tick, your filter word and a copy of upcoming shoots stay on your device. The location of each shoot is sent to Postcodes.io or Open-Meteo to find it on the map and get its forecast, never the event title or anything else. Remove or Disconnect deletes the link and the copy on your device (and removes the app's access from your Google account).",
  },
  {
    title: 'No tracking',
    body: 'No adverts, no analytics and no tracking. Weather alerts will come in a later update, and this page will say exactly what they use before you turn them on.',
  },
];

export default function PrivacyScreen() {
  const t = useTheme();
  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
        {SECTIONS.map((s) => (
          <Card key={s.title} style={styles.card}>
            <T w="bold" style={{ fontSize: 16 }}>
              {s.title}
            </T>
            <T style={{ fontSize: 14, lineHeight: 20 }}>{s.body}</T>
          </Card>
        ))}
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { marginBottom: 10, gap: 4 },
});
