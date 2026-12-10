import { ScrollView, StyleSheet } from 'react-native';

import { Card } from '@/ui/coming-soon';
import { PageBg } from '@/ui/page';
import { T } from '@/ui/text';

/**
 * About MyKoki (Neil, 2026-12-10): background to the founder and the app. PLACEHOLDER words until
 * Neil sends his own; a short version may also go on the welcome page later.
 */
const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'The founder',
    body: '[Placeholder] A few lines about the founder: an architecture and interiors photographer working across the UK and overseas, and why the usual weather apps weren\'t enough for planning shoots.',
  },
  {
    title: 'Why MyKoki',
    body: '[Placeholder] What the app is for: one simple score for the light, the sun\'s path and cloud cover, and early warnings for booked shoots, so photographers can plan with confidence and talk to clients sooner.',
  },
  {
    title: 'Built for photographers, by photographers',
    body: '[Placeholder] Who it\'s for: professional photographers first, keen hobbyists too, with more genres (night, astro, landscape and more) to follow.',
  },
];

export default function AboutScreen() {
  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
        {SECTIONS.map((s) => (
          <Card key={s.title} style={styles.card}>
            <T w="bold" style={{ fontSize: 16 }}>
              {s.title}
            </T>
            <T style={{ fontSize: 15, lineHeight: 22 }}>{s.body}</T>
          </Card>
        ))}
      </ScrollView>
    </PageBg>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  card: { marginBottom: 10, gap: 6 },
});
