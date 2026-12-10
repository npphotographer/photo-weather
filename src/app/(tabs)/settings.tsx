import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { TEMP_UNITS, WIND_UNITS } from '@/lib/units';
import { ChevronIcon, MapIcon, MoonIcon, SunIcon, ThermometerIcon, WindIcon } from '@/ui/icons';
import { T } from '@/ui/text';
import { useThemeChoice, useTheme, type Theme, PAGE_MAX_WIDTH, glass } from '@/ui/theme';
import { useUnits } from '@/ui/units';
import { NavMenuButton } from '@/ui/nav-menu';
import { PageBg } from '@/ui/page';

/**
 * Settings (approved mock-up 2026-12-08): theme, units and About. The calendar moved to My shoots
 * and the weather alerts to My alerts (Neil, 2026-12-10).
 */
export default function SettingsScreen() {
  const t = useTheme();
  const [choice, setChoice] = useThemeChoice();
  const { units, setUnits } = useUnits();
  const insets = useSafeAreaInsets();
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 20 }]}>
        <View style={styles.titleRow}>
          <T w="bold" style={{ fontSize: 24 }} accessibilityRole="header">
            My settings
          </T>
          <NavMenuButton />
        </View>

        <Head>Appearance</Head>
        <Card>
          <View style={styles.row}>
            {t.dark ? <MoonIcon size={24} color={t.text} /> : <SunIcon size={24} color={t.text} />}
            <T w="semibold" style={styles.label}>
              Theme
            </T>
            <Segmented
              options={['Auto', 'Day', 'Night']}
              value={choice === 'auto' ? 'Auto' : choice === 'night' ? 'Night' : 'Day'}
              onPick={(v) => setChoice(v === 'Auto' ? 'auto' : v === 'Night' ? 'night' : 'day')}
              label="Theme"
            />
          </View>
          {choice === 'auto' && (
            <T muted style={{ fontSize: 13, paddingBottom: 10 }}>
              Auto switches to the night look at sunset and back at sunrise, for the place you're looking at.
            </T>
          )}
          <Line />
          <View style={[styles.row, { paddingVertical: 4 }]}>
            <MapIcon size={24} color={t.text} />
            <View style={{ flex: 1, gap: 2 }}>
              <T w="semibold" style={{ fontSize: 14 }}>
                Maps
              </T>
              <T muted style={{ fontSize: 12 }}>
                {t.dark ? 'Fiord (night)' : 'Bright (day)'}
              </T>
            </View>
            <MapPreview t={t} />
          </View>
          <T muted style={styles.sub}>
            Every screen and map follows this.
          </T>
        </Card>

        <Head>Units</Head>
        <Card>
          <View style={styles.row}>
            <ThermometerIcon size={24} color={t.text} />
            <T w="semibold" style={styles.label}>
              Temperature
            </T>
            <Segmented options={TEMP_UNITS} value={units.temp} onPick={(v) => setUnits({ temp: v })} label="Temperature unit" />
          </View>
          <Line />
          <View style={styles.row}>
            <WindIcon size={24} color={t.text} />
            <T w="semibold" style={styles.label}>
              Wind
            </T>
            <Segmented options={WIND_UNITS} value={units.wind} onPick={(v) => setUnits({ wind: v })} label="Wind speed unit" />
          </View>
        </Card>

        <Head>About</Head>
        <Card>
          <AboutLink href="/about" label="About MyKoki" sub="The founder, and why the app exists" />
        </Card>

        <Head>Info</Head>
        <Card>
          <AboutLink href="/credits" label="Data sources and credits" sub="Weather, maps and place search" />
          <Line />
          <AboutLink href="/privacy" label="Privacy" sub="What the app stores and why" />
          <Line />
          <View style={styles.row}>
            <View style={{ flex: 1, gap: 2 }}>
              <T w="semibold" style={{ fontSize: 14 }}>
                Version
              </T>
              <T muted style={{ fontSize: 12 }}>
                {version}
              </T>
            </View>
          </View>
        </Card>
      </ScrollView>
    </PageBg>
  );
}

function Head({ children }: { children: string }) {
  return (
    <T muted w="semibold" style={styles.head} accessibilityRole="header">
      {children}
    </T>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return <View style={[styles.card, glass(t)]}>{children}</View>;
}

function Line() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.border }} />;
}

function Segmented<V extends string>({
  options,
  value,
  onPick,
  label,
}: {
  options: readonly V[];
  value: V;
  onPick: (v: V) => void;
  label: string;
}) {
  const t = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.seg, { backgroundColor: t.field }]}
    >
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onPick(o)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.segBtn, on && { backgroundColor: 'rgba(255,255,255,0.18)', ...styles.segOn }]}
          >
            <T w="semibold" style={{ fontSize: 13, color: on ? t.text : t.muted }}>
              {o}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

function AboutLink({ href, label, sub }: { href: '/credits' | '/privacy' | '/about'; label: string; sub: string }) {
  const t = useTheme();
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" style={styles.row}>
        <View style={{ flex: 1, gap: 2 }}>
          <T w="semibold" style={{ fontSize: 14 }}>
            {label}
          </T>
          <T muted style={{ fontSize: 12 }}>
            {sub}
          </T>
        </View>
        <ChevronIcon size={16} color={t.text} />
      </Pressable>
    </Link>
  );
}

/** Small sketch of the current map style's colours (Bright by day, Fiord by night). */
function MapPreview({ t }: { t: Theme }) {
  const m = t.dark
    ? { land: '#45516e', water: '#38435c', park: '#3e4c63', road: '#6f7f99', minor: '#56627c', major: '#8a99b3' }
    : { land: '#f8f4f0', water: '#a0c8f0', park: '#d8e8c8', road: '#ffffff', minor: '#ffffff', major: '#fcd97a' };
  return (
    <Svg
      width={120}
      height={72}
      viewBox="0 0 120 72"
      accessibilityLabel={`${t.dark ? 'Fiord' : 'Bright'} map preview`}
      style={{ borderRadius: 8, overflow: 'hidden' }}
    >
      <Rect width="120" height="72" rx="8" fill={m.land} />
      <Path d="M0 50 C25 44 40 60 70 52 S110 40 120 46 V64 a8 8 0 0 1 -8 8 H8 a8 8 0 0 1 -8 -8z" fill={m.water} />
      <Rect x="72" y="8" width="30" height="20" rx="3" fill={m.park} />
      <Path d="M0 30 H120 M38 0 V72 M86 0 L64 72" stroke={m.road} strokeWidth={4} fill="none" />
      <Path d="M0 14 H60 M14 0 V40 M60 30 L100 0" stroke={m.minor} strokeWidth={2} fill="none" />
      <Path d="M0 30 H120" stroke={m.major} strokeWidth={2.5} fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 32, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 16,
    paddingBottom: 10,
    minHeight: 44,
  },
  head: { fontSize: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6 },
  card: { marginHorizontal: 16, marginBottom: 8, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1, fontSize: 14 },
  sub: { fontSize: 12, paddingBottom: 4 },
  seg: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 8 },
  segBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  segOn: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});
