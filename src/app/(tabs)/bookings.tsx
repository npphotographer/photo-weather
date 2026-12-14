import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { explainEmpty, toBookings, type Booking, type EmptyReason } from '@/lib/bookings';
import { formatDay, formatTime } from '@/lib/time';
import { CalendarChoices } from '@/ui/calendar-choices';
import { CalendarConnect } from '@/ui/calendar-connect';
import { hideBookings, refreshCalendar, startDemo, unhideBookings, useCalendar } from '@/ui/calendar-store';
import { HourDetail, LightBadge } from '@/ui/forecast-view';
import { CalendarIcon, CheckIcon, ChevronIcon, ClockIcon, PinIcon } from '@/ui/icons';
import { NavMenuButton } from '@/ui/nav-menu';
import { T } from '@/ui/text';
import { PAGE_MAX_WIDTH, useTheme, glass } from '@/ui/theme';
import { useBookingWeather, type BookingWeather } from '@/ui/use-booking-scores';
import { PageBg } from '@/ui/page';

/** Calendar is read again when the screen opens, at most this often. */
const STALE_MS = 15 * 60_000;

/**
 * My shoots (was My bookings; approved mock-up 2026-12-08): booked shoots from the calendar, each
 * with a score. The calendar choices live here, and the weather alerts on My alerts (Neil, 2026-12-10).
 */
export default function BookingsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const cal = useCalendar();
  const { demo } = useLocalSearchParams<{ demo?: string }>();
  const [open, setOpen] = useState<string | null>(null);
  // Select and remove shoots from the list (Neil, 2026-12-11).
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[] | null>(null);
  // Shoots drop off once they are over, so the list is checked again every minute.
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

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
    () => (cal.connected ? toBookings(cal.events, { calendars: cal.selected, filter: cal.filter, hidden: cal.hidden, now }) : []),
    [cal.connected, cal.events, cal.selected, cal.filter, cal.hidden, now],
  );
  const removedCount = useMemo(
    () => (cal.connected && cal.hidden.length ? explainEmpty(cal.events, { calendars: cal.selected, filter: cal.filter, hidden: cal.hidden, now }).removed : 0),
    [cal.connected, cal.events, cal.selected, cal.filter, cal.hidden, now],
  );
  const endSelect = () => {
    setSelecting(false);
    setPicked([]);
  };
  const removePicked = () => {
    if (!picked.length) return;
    hideBookings(picked);
    setRemoved(picked);
    endSelect();
  };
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
            My shoots
          </T>
          <NavMenuButton />
        </View>

        <View style={[styles.card, glass(t)]}>
          <CalendarConnect />
          {cal.connected && <CalendarChoices />}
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
          <View style={[styles.card, glass(t)]}>
            <T style={{ fontSize: 13, lineHeight: 18 }}>{cal.note}</T>
          </View>
        )}

        {cal.connected ? (
          <View style={{ gap: 8, paddingTop: 4 }}>
            <View style={styles.listHead}>
              <T muted w="semibold" style={{ fontSize: 12, flex: 1 }}>
                {selecting ? (picked.length ? `${picked.length} selected` : 'Tap shoots to select them') : 'Upcoming shoots'}
              </T>
              {(bookings.length > 0 || selecting) && (
                <Pressable
                  onPress={() => (selecting ? endSelect() : (setSelecting(true), setOpen(null)))}
                  accessibilityRole="button"
                  hitSlop={8}
                  style={{ minHeight: 32, justifyContent: 'center' }}
                >
                  <T w="semibold" style={{ fontSize: 13, color: t.accent }}>
                    {selecting ? 'Cancel' : 'Select'}
                  </T>
                </Pressable>
              )}
            </View>
            {removed && !selecting && (
              <View style={[styles.card, glass(t), styles.undoRow]}>
                <T style={{ fontSize: 13, flex: 1 }}>
                  {removed.length === 1 ? 'Shoot removed from this list.' : `${removed.length} shoots removed from this list.`} Your calendar isn’t changed.
                </T>
                <Pressable
                  onPress={() => {
                    unhideBookings(removed);
                    setRemoved(null);
                  }}
                  accessibilityRole="button"
                  hitSlop={8}
                  style={{ minHeight: 32, justifyContent: 'center' }}
                >
                  <T w="semibold" style={{ fontSize: 13, color: t.accent }}>
                    Undo
                  </T>
                </Pressable>
              </View>
            )}
            {bookings.length === 0 && !cal.busy && (
              <View style={[styles.card, glass(t)]}>
                <T style={{ fontSize: 14 }}>No upcoming shoots found in the next 60 days.</T>
                {emptyLines(explainEmpty(cal.events, { calendars: cal.selected, filter: cal.filter, hidden: cal.hidden, now }), cal.filter, cal.readCount).map((line, i) => (
                  <T key={i} muted style={{ fontSize: 13, lineHeight: 18 }}>
                    {line}
                  </T>
                ))}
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
                selecting={selecting}
                picked={picked.includes(b.id)}
                onPick={() => setPicked(picked.includes(b.id) ? picked.filter((x) => x !== b.id) : [...picked, b.id])}
              />
            ))}
            {selecting && (
              <Pressable
                onPress={removePicked}
                disabled={!picked.length}
                accessibilityRole="button"
                style={[styles.removeButton, { backgroundColor: t.accent }, !picked.length && { opacity: 0.45 }]}
              >
                <T w="semibold" style={{ fontSize: 14, color: t.onAccent }}>
                  {picked.length ? `Remove ${picked.length} from list` : 'Remove from list'}
                </T>
              </Pressable>
            )}
            {removedCount > 0 && !selecting && (
              <Pressable onPress={() => (unhideBookings(), setRemoved(null))} accessibilityRole="button" hitSlop={8} style={{ minHeight: 32, justifyContent: 'center', paddingHorizontal: 2 }}>
                <T w="semibold" style={{ fontSize: 13, color: t.accent }}>
                  {removedCount === 1 ? 'Show 1 removed shoot' : `Show ${removedCount} removed shoots`}
                </T>
              </Pressable>
            )}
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
              Connect your calendar above to see your shoots here with a traffic-light forecast for each. The app only reads your calendar, and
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
  return `Shoots are events in ${where} that have a location${titles}. Change this above. Tap a shoot to see the weather at its start time.`;
}

const short = (e: { title: string; start: number; date?: string }) =>
  `"${e.title || 'Untitled'}" (${e.date ? formatDay(Date.parse(`${e.date}T12:00:00Z`), 'UTC') : formatDay(e.start, localTz())})`;

/** What the app found in the calendar, so an empty list says what to change (Neil, 2026-12-10). */
function emptyLines(r: EmptyReason, filter: string, readCount: number | null): string[] {
  const word = filter.trim();
  const lines: string[] = [];
  if (r.upcoming === 0 && r.removed) return [`You removed ${r.removed === 1 ? 'the only upcoming shoot' : `all ${r.removed} upcoming shoots`} from this list.`];
  const read = readCount !== null ? `The calendar link holds ${readCount} event${readCount === 1 ? '' : 's'} in all. ` : '';
  if (r.upcoming === 0) {
    lines.push(
      readCount === 0
        ? 'The calendar link is empty. Check you copied the secret address of the calendar your shoots are in. New events can take a few hours to reach the link.'
        : `${read}None of them are in the next 60 days. Check this is the calendar your shoots are in. New events can take a few hours to reach the link.`,
    );
    return lines;
  }
  lines.push(
    `${read}${r.upcoming} upcoming: ${r.withLocation} with a location${word ? `, ${r.withWord} starting with "${word}"` : ''}.`,
  );
  if (r.removed) lines.push(`${r.removed} removed from this list by you (see below).`);
  if (r.wordNoLocation.length)
    lines.push(`These have no location, so they can't get a forecast: ${r.wordNoLocation.map(short).join(', ')}. Add the address in your calendar.`);
  if (word && r.otherTitles.length)
    lines.push(`Upcoming titles that don't start with "${word}": ${r.otherTitles.map(short).join(', ')}.`);
  return lines;
}

function when(b: Booking, w: BookingWeather): string {
  if (b.date) return `${formatDay(Date.parse(`${b.date}T12:00:00Z`), 'UTC')} · All day`;
  const tz = 'tz' in w ? w.tz : localTz();
  return `${formatDay(b.start, tz)} · ${formatTime(b.start, tz)}`;
}

function BookingRow({
  b,
  w,
  open,
  onToggle,
  selecting,
  picked,
  onPick,
}: {
  b: Booking;
  w: BookingWeather;
  open: boolean;
  onToggle: () => void;
  selecting: boolean;
  picked: boolean;
  onPick: () => void;
}) {
  const t = useTheme();
  const band = w.status === 'ok' ? w.hour.band : null;
  const mode = w.status === 'ok' ? w.hour.mode : 'day';
  return (
    <View style={[styles.cardFlat, glass(t)]}>
      <Pressable
        onPress={selecting ? onPick : onToggle}
        accessibilityRole={selecting ? 'checkbox' : 'button'}
        accessibilityState={selecting ? { checked: picked } : { expanded: open }}
        style={styles.rowHead}
      >
        {selecting ? (
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <View style={[styles.pick, picked ? { backgroundColor: t.accent, borderColor: t.accent } : { borderColor: t.muted }]}>
              {picked && <CheckIcon size={14} color={t.onAccent} />}
            </View>
          </View>
        ) : w.status === 'loading' ? (
          <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={t.muted} />
          </View>
        ) : (
          <LightBadge band={band} mode={mode} size={40} />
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
        {!selecting && (
          <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
            <ChevronIcon size={16} color={t.muted} />
          </View>
        )}
      </Pressable>
      {open && !selecting && <BookingDetail b={b} w={w} />}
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
        ? `Too far ahead for the forecast. The light appears from ${formatDay(w.from, w.tz)}.`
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
  card: { borderRadius: 8, paddingVertical: 12, paddingHorizontal: 14, gap: 10 },
  cardFlat: { borderRadius: 8, overflow: 'hidden' },
  updatedRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 8 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 12, minHeight: 64 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { borderTopWidth: 1, paddingTop: 8, paddingBottom: 12, paddingHorizontal: 14, gap: 6 },
  listHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 2, minHeight: 32 },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  removeButton: { minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  empty: { paddingVertical: 40, paddingHorizontal: 20, alignItems: 'center', gap: 10 },
});
