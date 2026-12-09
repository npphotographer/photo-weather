import Constants from 'expo-constants';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { TEMP_UNITS, WIND_UNITS } from '@/lib/units';
import { AlertToggles } from '@/ui/alert-prefs';
import { CalendarConnect } from '@/ui/calendar-connect';
import { setCalendarFilter, setCalendarSelected, useCalendar } from '@/ui/calendar-store';
import { BellIcon, CalendarIcon, CheckIcon, ChevronIcon, MapIcon, MoonIcon, SunIcon, ThermometerIcon, WindIcon } from '@/ui/icons';
import { T } from '@/ui/text';
import { useSetNight, useTheme, type Theme, PAGE_MAX_WIDTH } from '@/ui/theme';
import { useUnits } from '@/ui/units';
import { NavMenuButton } from '@/ui/nav-menu';
import { PageBg } from '@/ui/page';

/** Settings (approved mock-up 2026-12-08). Google Calendar from stage 5; alerts arrive in stage 6. */
export default function SettingsScreen() {
  const t = useTheme();
  const setNight = useSetNight();
  const { units, setUnits } = useUnits();
  const insets = useSafeAreaInsets();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const cal = useCalendar();

  return (
    <PageBg>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.page, { paddingTop: insets.top + 20 }]}>
        <View style={styles.titleRow}>
          <T w="bold" style={{ fontSize: 24 }} accessibilityRole="header">
            Settings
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
            <Segmented options={['Day', 'Night']} value={t.dark ? 'Night' : 'Day'} onPick={(v) => setNight(v === 'Night')} label="Theme" />
          </View>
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

        <Head>My bookings</Head>
        <Card>
          <CalendarConnect />
          {cal.connected && <CalendarChoices />}
          <Line />
          <View style={styles.row}>
            <CalendarIcon size={24} color={t.muted} />
            <T muted style={{ flex: 1, fontSize: 12, lineHeight: 17 }}>
              Outlook and iCloud calendars can be added by link too. Reading your phone's own calendar comes in a later update.
            </T>
          </View>
          <Line />
          <View style={styles.row}>
            <BellIcon size={24} color={t.text} />
            <View style={{ flex: 1, gap: 2 }}>
              <T w="semibold" style={{ fontSize: 14 }}>
                Weather alerts
              </T>
              <T muted style={{ fontSize: 12, lineHeight: 17 }}>
                Enable alerts to be notified about weather forecasts and changes that could impact your planned shoots. The alerts start in
                a later update.
              </T>
            </View>
          </View>
          <View style={{ paddingLeft: 36 }}>
            <AlertToggles />
          </View>
        </Card>

        <Head>About</Head>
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

/** Which calendars hold shoots, and the optional word shoot titles start with. */
function CalendarChoices() {
  const t = useTheme();
  const cal = useCalendar();
  const [word, setWord] = useState(cal.filter);
  return (
    <View style={{ gap: 4, paddingLeft: 40 }}>
      <T muted style={{ fontSize: 12, lineHeight: 17 }}>
        {cal.source === 'google'
          ? 'Tick the calendars that hold your shoots. Events with a location become bookings, named by their title.'
          : 'Events with a location become bookings, named by their title.'}
      </T>
      {cal.source === 'google' && cal.calendars.length === 0 && (
        <T muted style={{ fontSize: 12, paddingVertical: 6 }}>
          {cal.busy ? 'Reading your calendars…' : 'No calendars found yet. Open My bookings and tap Refresh.'}
        </T>
      )}
      {cal.source === 'google' &&
        cal.calendars.map((c) => {
          const on = cal.selected.includes(c.id);
          return (
            <Pressable
              key={c.id}
              onPress={() => setCalendarSelected(c.id, !on)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={[styles.row, { minHeight: 40 }]}
            >
              <View style={[styles.box, on ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: t.muted }]}>
                {on && <CheckIcon size={14} color={t.dark ? '#10201f' : '#ffffff'} />}
              </View>
              <T style={{ flex: 1, fontSize: 14 }} numberOfLines={1}>
                {c.name}
              </T>
            </Pressable>
          );
        })}
      <T w="semibold" style={{ fontSize: 13, paddingTop: 8 }}>
        Filter word (optional)
      </T>
      <TextInput
        value={word}
        onChangeText={setWord}
        onBlur={() => setCalendarFilter(word)}
        onSubmitEditing={() => setCalendarFilter(word)}
        placeholder="e.g. JOB:"
        placeholderTextColor={t.muted}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel="Filter word"
        style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.dark ? 'rgba(255,255,255,0.06)' : '#ffffff' }]}
      />
      <T muted style={{ fontSize: 12, lineHeight: 17, paddingBottom: 4 }}>
        Only events whose title starts with this word count as shoots, and the word is left off the name. Leave it empty to use every event
        with a location.
      </T>
    </View>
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
  return <View style={[styles.card, { backgroundColor: t.card }]}>{children}</View>;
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
      style={[styles.seg, { backgroundColor: t.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }]}
    >
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onPick(o)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={[styles.segBtn, on && { backgroundColor: t.dark ? '#3a4048' : '#ffffff', ...styles.segOn }]}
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

function AboutLink({ href, label, sub }: { href: '/credits' | '/privacy'; label: string; sub: string }) {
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
  card: { marginHorizontal: 16, marginBottom: 8, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 14, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  label: { flex: 1, fontSize: 14 },
  sub: { fontSize: 12, paddingBottom: 4 },
  seg: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: 12 },
  segBtn: { minHeight: 36, paddingHorizontal: 12, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 15, fontFamily: 'Inter_400Regular' },
  segOn: { shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
});
