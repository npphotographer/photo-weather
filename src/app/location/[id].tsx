import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { bestSlots, headline, type HourScore } from '@/lib/score';
import { loadLocations, removeLocation, upsertLocation } from '@/lib/storage';
import { compassPoint, dayLight } from '@/lib/sun';
import { formatDay, formatTime, groupByDay } from '@/lib/time';
import { LIGHT_GOALS, type LightGoal, type SavedLocation } from '@/lib/types';
import { Attribution, Button, Card, Chip, ScoreBadge, SectionTitle } from '@/ui/components';
import { scoreColour, scoreWord, useTheme } from '@/ui/theme';
import { useForecast } from '@/ui/use-forecast';

const CONFIDENCE_TEXT = { high: 'High confidence', medium: 'Medium confidence', low: 'Low confidence: more than a week ahead' };

export default function LocationScreen() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loc, setLoc] = useState<SavedLocation | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    loadLocations().then((list) => setLoc(list.find((l) => l.id === id) ?? null));
  }, [id]);

  const { forecast, scores, loading, error, refresh } = useForecast(loc);
  const tz = forecast?.timezone ?? 'Europe/London';
  const best = useMemo(() => bestSlots(scores, 5), [scores]);
  const days = useMemo(() => groupByDay(scores, tz), [scores, tz]);
  const selected = days.find((d) => d.key === day) ?? days[0];

  async function setGoal(goal: LightGoal) {
    if (!loc) return;
    const next = { ...loc, goal };
    setLoc(next);
    await upsertLocation(next);
  }

  async function remove() {
    if (!loc) return;
    await removeLocation(loc.id);
    router.back();
  }

  if (!loc) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg, padding: 24 }}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}>
      <Stack.Screen options={{ title: loc.name }} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {LIGHT_GOALS.map((g) => (
          <Chip key={g.id} label={g.label} selected={loc.goal === g.id} onPress={() => setGoal(g.id)} />
        ))}
      </View>
      <Text style={{ color: t.muted, fontSize: 14 }}>{LIGHT_GOALS.find((g) => g.id === loc.goal)?.description}</Text>
      {error && <Text style={{ color: t.poor, marginTop: 8 }}>{error}</Text>}
      {loading && !forecast && <ActivityIndicator style={{ marginTop: 24 }} color={t.accent} />}

      {forecast && (
        <>
          <SectionTitle>Best times</SectionTitle>
          {best.length === 0 && (
            <Card>
              <Text style={{ color: t.ink }}>No slot scores 5 or more in the next 15 days for this light.</Text>
            </Card>
          )}
          {best.map((s) => (
            <Pressable key={s.time} onPress={() => setOpen(open === s.time ? null : s.time)} accessibilityRole="button">
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <ScoreBadge score={s.score} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={{ color: t.ink, fontSize: 16, fontWeight: '700' }}>
                      {formatDay(s.time, tz)}, {formatTime(s.time, tz)}
                    </Text>
                    <Text style={{ color: t.muted, fontSize: 14 }}>
                      {headline(s)} · {CONFIDENCE_TEXT[s.confidence]}
                    </Text>
                  </View>
                </View>
                {open === s.time && <Explainer s={s} />}
              </Card>
            </Pressable>
          ))}

          <SectionTitle>Day by day</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            {days.map((d) => {
              const top = d.items.reduce<number | null>((m, h) => (h.score !== null && (m === null || h.score > m) ? h.score : m), null);
              const isSel = selected?.key === d.key;
              return (
                <Pressable
                  key={d.key}
                  onPress={() => setDay(d.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSel }}
                  style={[styles.day, { borderColor: isSel ? t.accent : t.line, backgroundColor: t.card }]}>
                  <Text style={{ color: t.muted, fontSize: 12, marginBottom: 6 }}>{formatDay(d.items[0].time, tz)}</Text>
                  <ScoreBadge score={top} size={36} />
                </Pressable>
              );
            })}
          </ScrollView>

          {selected && (
            <>
              <LightTimes time={selected.items[0].time} lat={loc.latitude} lon={loc.longitude} tz={tz} />
              {selected.items
                .filter((s) => s.score !== null)
                .map((s) => (
                  <HourRow key={s.time} s={s} tz={tz} open={open === s.time} onPress={() => setOpen(open === s.time ? null : s.time)} />
                ))}
              {selected.items.every((s) => s.score === null) && (
                <Text style={{ color: t.muted, marginVertical: 8 }}>No hours left on this day for this light.</Text>
              )}
            </>
          )}
          <Text style={{ color: t.muted, fontSize: 13, marginTop: 8 }}>
            Updated {formatDay(forecast.fetchedAt, tz)} {formatTime(forecast.fetchedAt, tz)} (location time). Pull down to refresh.
          </Text>
        </>
      )}

      <View style={{ marginTop: 24 }}>
        <Button label="Delete this location" kind="danger" onPress={remove} />
      </View>
      <Attribution />
    </ScrollView>
  );
}

function LightTimes({ time, lat, lon, tz }: { time: number; lat: number; lon: number; tz: string }) {
  const t = useTheme();
  const d = dayLight(time + 12 * 3600_000, lat, lon);
  const f = (x: Date | null) => (x ? formatTime(x.getTime(), tz) : '–');
  const rows: [string, string][] = [
    ['Blue hour', `${f(d.morningBlue[0])}–${f(d.morningBlue[1])}`],
    ['Golden hour', `${f(d.morningGolden[0])}–${f(d.morningGolden[1])}`],
    ['Sunrise / sunset', `${f(d.sunrise)} / ${f(d.sunset)}`],
    ['Golden hour', `${f(d.eveningGolden[0])}–${f(d.eveningGolden[1])}`],
    ['Blue hour', `${f(d.eveningBlue[0])}–${f(d.eveningBlue[1])}`],
  ];
  return (
    <Card>
      {rows.map(([k, v], i) => (
        <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
          <Text style={{ color: t.muted }}>{k}</Text>
          <Text style={{ color: t.ink, fontVariant: ['tabular-nums'] }}>{v}</Text>
        </View>
      ))}
    </Card>
  );
}

function HourRow({ s, tz, open, onPress }: { s: HourScore; tz: string; open: boolean; onPress: () => void }) {
  const t = useTheme();
  const p = s.point;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.hour, { borderColor: t.line }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ color: t.ink, width: 52, fontVariant: ['tabular-nums'], fontWeight: '600' }}>{formatTime(s.time, tz)}</Text>
        <View style={{ flex: 1, height: 10, backgroundColor: t.line, borderRadius: 5, overflow: 'hidden', marginRight: 10 }}>
          <View style={{ width: `${(s.score ?? 0) * 10}%`, height: '100%', backgroundColor: scoreColour(t, s.score) }} />
        </View>
        <Text style={{ color: t.ink, width: 34, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
          {s.score === null ? '–' : s.score.toFixed(1)}
        </Text>
      </View>
      <Text style={{ color: t.muted, fontSize: 13, marginTop: 4, marginLeft: 52 }}>
        Cloud L {Math.round(p.cloudLow)} · M {Math.round(p.cloudMid)} · H {Math.round(p.cloudHigh)}% · Rain{' '}
        {p.precipProbability ?? '–'}% · Wind {Math.round(p.windSpeed)} mph
      </Text>
      {open && <Explainer s={s} />}
    </Pressable>
  );
}

function Explainer({ s }: { s: HourScore }) {
  const t = useTheme();
  const p = s.point;
  const icon = { good: '+', bad: '−', neutral: '·' } as const;
  const colour = { good: t.good, bad: t.poor, neutral: t.muted } as const;
  return (
    <View style={{ marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.line, paddingTop: 10 }}>
      <Text style={{ color: t.ink, fontWeight: '700', marginBottom: 4 }}>
        {scoreWord(s.score)}
        {s.score !== null ? ` (${s.score.toFixed(1)} out of 10)` : ''}
      </Text>
      {s.reasons.map((r, i) => (
        <Text key={i} style={{ color: t.ink, fontSize: 14, marginVertical: 1 }}>
          <Text style={{ color: colour[r.impact], fontWeight: '700' }}>{icon[r.impact]} </Text>
          {r.text}
        </Text>
      ))}
      <Text style={{ color: t.muted, fontSize: 13, marginTop: 6 }}>
        Sun {Math.round(s.sunAltitude)}° high, from the {compassPoint(s.sunAzimuth)} ({Math.round(s.sunAzimuth)}°). Gusts{' '}
        {Math.round(p.windGust)} mph. {p.visibility !== null ? `Visibility ${(p.visibility / 1000).toFixed(0)} km. ` : ''}
        {Math.round(p.temperature)}°C.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  day: { borderWidth: 1, borderRadius: 12, padding: 10, marginRight: 8, alignItems: 'center', minWidth: 76 },
  hour: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
