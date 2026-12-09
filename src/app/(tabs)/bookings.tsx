import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toBookings, type Booking } from '@/lib/bookings';
import { formatDay, formatTime } from '@/lib/time';
import { AlertToggles } from '@/ui/alert-prefs';
import { CalendarConnect } from '@/ui/calendar-connect';
import { refreshCalendar, startDemo, useCalendar } from '@/ui/calendar-store';
import { Badge, HourDetail } from '@/ui/forecast-view';
import { BellIcon, CalendarIcon, ChevronIcon, ClockIcon, PinIcon } from '@/ui/icons';
import { NavMenuButton } from '@/ui/nav-menu';
import { T } from '@/ui/text';
import { PAGE_MAX_WIDTH, useTheme } from '@/ui/theme';
import { useBookingWeather, type BookingWeather } from '@/ui/use-booking-scores';
import { PageBg } from '@/ui/page';

/** Calendar is read again when the screen opens, at most this often. */
const STALE_MS = 15 * 60_000;

/** My bookings (approved mock-up 2026-12-08): booked shoots from Google Calendar, each with a score. */
export default function BookingsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const cal = useCalendar();
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [open, setOpen] = useState<string | null>(null);

  // Browser preview with sample bookings: /bookings?demo=1
  useEffect(() => {
    if (Platform.OS === 'web' && demo === '1' && !cal.demo) startDemo();
  }, [demo, cal.demo]);

  useFocusEffect(
    useCallback(() => {
      if (cal.loaded && cal.connected && (!cal.updatedAt || Date.now() - cal.updatedAt > STALE_MS)) refreshCalendar(false);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cal.loaded, cal.connected]),
  );

  const bookings = useMemo(
    () => (cal.connected ? toBookings(cal.events, { calendars: cal.selected, filter: cal.filter }) : []),
    [cal.connected, cal.events, cal.selected, cal.filter],
  );
  const { weather, reload } = useBookingWeather(bookings);

  const updated = cal.updatedAt ? `Updated ${formatDay(cal.updatedAt, localTz())}, ${formatTime(cal.updatedAt, localTz())}` : null;

  return (
    <PageBg>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 32 }]}
        refreshControl={
          cal.connected ? (
            <RefreshControl
              refreshing={cal.busy}
              onRefresh={() => {
                refreshCalendar(true);
                reload();
              }}
              tintColor={t.muted}
            />
          ) : undefined
        }
      >
        <View style={styles.titleRow}>
          <T w="bold" style={{ fontSize: 24 }} accessibilityRole="header">
            My bookings
          </T>
          <NavMenuButton />
        </View>

        <View style={[styles.card, { backgroundColor: t.card }]}>
          <CalendarConnect />
          {cal.connected && (
            <View style={[styles.updatedRow, { borderTopColor: t.border }]}>
              <T muted style={{ fontSize: 12, flex: 1 }}>
                {cal.busy ? 'Reading your calendar…' : (updated ?? '')}
              </T>
              {!cal.demo && (
                <Pressable
                  onPress={() => {
                    refreshCalendar(true);
                    reload();
                  }}
                  disabled={cal.busy}
                  accessibilityRole="button"
                  hitSlop={8}
                  style={{ minHeight: 32, justifyContent: 'center' }}
                >
                  <T w="semibold" style={{ fontSize: 13, color: t.accent }}>
                    Refresh
                  </T>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {cal.note && (
          <View style={[styles.card, { backgroundColor: t.card }]}>
            <T style={{ fontSize: 13, lineHeight: 18 }}>{cal.note}</T>
          </View>
        )}

        <View style={[styles.card, { backgroundColor: t.card, gap: 8 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <BellIcon size={24} color={t.text} />
            <T w="bold" style={{ fontSize: 15, flex: 1 }}>
              Weather alerts
            </T>
          </View>
          <T style={{ fontSize: 13, lineHeight: 18 }}>
            Enable alerts to be notified about weather forecasts and changes that could impact your planned shoots.
          </T>
          <AlertToggles />
          <T muted style={{ fontSize: 12 }}>
            Your choices are saved now. The alerts themselves start in a later update.
          </T>
        </View>

        {cal.connected ? (
          <View style={{ gap: 8, paddingTop: 4 }}>
            <T muted w="semibold" style={{ fontSize: 12, paddingHorizontal: 2, paddingVertical: 4 }}>
              Upcoming shoots
            </T>
            {bookings.length === 0 && !cal.busy && (
              <View style={[styles.card, { backgroundColor: t.card }]}>
                <T style={{ fontSize: 14 }}>No upcoming shoots found in the next 60 days.</T>
              </View>
            )}
            {bookings.length === 0 && cal.busy && <ActivityIndicator color={t.accent} style={{ marginTop: 16 }} />}
            {bookings.map((b) => (
              <BookingRow
                key={b.id}
                b={b}
                w={weather[b.id] ?? { status: 'loading' }}
                open={open === b.id}
                onToggle={() => setOpen(open === b.id ? null : b.id)}
              />
            ))}
            <T muted style={{ fontSize: 11, lineHeight: 15, paddingHorizontal: 2, paddingTop: 6 }}>
              {hint(cal.filter, cal.selected.length)}
            </T>
          </View>
        ) : (
          <View style={styles.empty}>
            <CalendarIcon size={56} color={t.muted} />
            <T w="semibold" style={{ fontSize: 15 }}>
              No bookings yet
            </T>
            <T muted style={{ fontSize: 13, lineHeight: 18, textAlign: 'center' }}>
              Connect your calendar above to see your shoots here with a forecast score for each. The app only reads your calendar, and
              never changes it.
            </T>
          </View>
        )}
      </ScrollView>
    </PageBg>
  );
}

const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function hint(filter: string, calendars: number): string {
  const where = calendars === 1 ? 'your calendar' : `your ${calendars} ticked calendars`;
  const titles = filter.trim() ? `, titled "${filter.trim()} Client name"` : '';
  return `Shoots are events in ${where} that have a location${titles}. Change this in Settings. Tap a shoot to see the weather at its start time.`;
}

function when(b: Booking, w: BookingWeather): string {
  if (b.date) return `${formatDay(Date.parse(`${b.date}T12:00:00Z`), 'UTC')} · All day`;
  const tz = 'tz' in w ? w.tz : localTz();
  return `${formatDay(b.start, tz)} · ${formatTime(b.start, tz)}`;
}

function BookingRow({ b, w, open, onToggle }: { b: Booking; w: BookingWeather; open: boolean; onToggle: () => void }) {
  const t = useTheme();
  const score = w.status === 'ok' ? w.hour.score : null;
  return (
    <View style={[styles.cardFlat, { backgroundColor: t.card }]}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.rowHead}>
        {w.status === 'loading' ? (
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={t.muted} />
          </View>
        ) : (
          <Badge score={score} size={40} />
        )}
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
          <T w="semibold" style={{ fontSize: 15 }} numberOfLines={2}>
            {b.client}
          </T>
          <View style={styles.meta}>
            <ClockIcon size={14} color={t.muted} />
            <T muted style={{ fontSize: 12 }}>
              {when(b, w)}
            </T>
          </View>
          <View style={styles.meta}>
            <PinIcon size={14} color={t.muted} />
            <T muted style={{ fontSize: 12, flex: 1 }} numberOfLines={2}>
              {b.location}
            </T>
          </View>
        </View>
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <ChevronIcon size={16} color={t.muted} />
        </View>
      </Pressable>
      {open && <BookingDetail b={b} w={w} />}
    </View>
  );
}

function BookingDetail({ b, w }: { b: Booking; w: BookingWeather }) {
  const t = useTheme();
  if (w.status === 'ok') {
    const at = formatTime(w.hour.time, w.tz);
    const title = w.allDay ? `All-day booking: best light at ${at}` : `At ${formatTime(b.start, w.tz)}, shoot start`;
    return <HourDetail h={w.hour} day={w.day} tz={w.tz} title={title} />;
  }
  const text =
    w.status === 'loading'
      ? 'Getting the forecast…'
      : w.status === 'later'
        ? `Too far ahead for the forecast. The score appears from ${formatDay(w.from, w.tz)}.`
        : w.status === 'noplace'
          ? "Couldn't find this place on the map. Adding a postcode or town to the event's location in your calendar will fix it."
          : `Couldn't get the forecast (${w.message}). Pull down to try again.`;
  return (
    <View style={[styles.detail, { borderTopColor: t.border }]}>
      <T style={{ fontSize: 13, lineHeight: 18 }}>{text}</T>
      {w.status === 'later' && (
        <T muted style={{ fontSize: 12 }}>
          Found as {w.place.name}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, maxWidth: PAGE_MAX_WIDTH, width: '100%', alignSelf: 'center', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 4, minHeight: 44 },
  card: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14, gap: 10 },
  cardFlat: { borderRadius: 14, overflow: 'hidden' },
  updatedRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 8 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, minHeight: 64 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { borderTopWidth: 1, paddingTop: 8, paddingBottom: 12, paddingHorizontal: 14, gap: 6 },
  empty: { paddingVertical: 40, paddingHorizontal: 20, alignItems: 'center', gap: 10 },
});
