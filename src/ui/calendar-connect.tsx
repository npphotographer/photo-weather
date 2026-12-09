import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { CalendarIcon } from './icons';
import { T } from './text';
import { useTheme } from './theme';
import { calendarReady, connectCalendar, disconnectCalendar, useCalendar } from './calendar-store';

/** "Google Calendar · Connected  [Disconnect]" row, on My bookings and in Settings. */
export function GoogleCalendarRow() {
  const t = useTheme();
  const cal = useCalendar();
  const ready = calendarReady() || cal.demo;
  const sub = cal.connected
    ? cal.email
      ? `Connected · ${cal.email}`
      : 'Connected'
    : ready
      ? 'Not connected'
      : 'Google sign-in is not set up yet';
  const on = cal.connected;
  return (
    <View style={styles.row}>
      <CalendarIcon size={28} color={t.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" style={{ fontSize: 14 }}>
          Google Calendar
        </T>
        <T muted style={{ fontSize: 12 }} numberOfLines={2}>
          {sub}
        </T>
      </View>
      {cal.busy && !on ? (
        <ActivityIndicator color={t.accent} />
      ) : (
        <Pressable
          disabled={!ready && !on}
          onPress={() => (on ? disconnectCalendar() : connectCalendar())}
          accessibilityRole="button"
          accessibilityLabel={on ? 'Disconnect Google Calendar' : 'Connect Google Calendar'}
          style={[
            styles.button,
            on ? { backgroundColor: t.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)' } : { backgroundColor: t.accent },
            !ready && !on && { opacity: 0.45 },
          ]}>
          <T w="semibold" style={{ fontSize: 13, color: on ? t.text : t.dark ? '#10201f' : '#ffffff' }}>
            {on ? 'Disconnect' : 'Connect'}
          </T>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  button: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
