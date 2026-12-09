import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { linkHint } from '@/lib/ical';

import { CalendarIcon, ChevronIcon } from './icons';
import { T } from './text';
import { useTheme } from './theme';
import { calendarReady, connectCalendar, connectIcal, disconnectCalendar, useCalendar } from './calendar-store';

/**
 * Connecting a calendar, on My bookings and in Settings. The simple way is a pasted private
 * iCal link (Neil, 2026-12-09: Google Cloud setup too hard); Google sign-in shows only once
 * it has been set up.
 */
export function CalendarConnect() {
  const cal = useCalendar();
  if (cal.connected && cal.source === 'google') return <GoogleCalendarRow />;
  if (cal.connected) return <LinkConnectedRow />;
  return (
    <View style={{ gap: 12 }}>
      <LinkForm />
      {calendarReady() && <GoogleCalendarRow />}
    </View>
  );
}

function ActionButton({ label, onPress, primary, disabled, a11y }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean; a11y: string }) {
  const t = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={[
        styles.button,
        primary ? { backgroundColor: t.accent } : { backgroundColor: t.dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.07)' },
        disabled && { opacity: 0.45 },
      ]}>
      <T w="semibold" style={{ fontSize: 13, color: primary ? (t.dark ? '#10201f' : '#ffffff') : t.text }}>
        {label}
      </T>
    </Pressable>
  );
}

function LinkConnectedRow() {
  const t = useTheme();
  const cal = useCalendar();
  const name = cal.calendars[0]?.name;
  return (
    <View style={styles.row}>
      <CalendarIcon size={28} color={t.text} />
      <View style={{ flex: 1, gap: 2 }}>
        <T w="semibold" style={{ fontSize: 14 }}>
          {name && name !== 'Calendar link' ? name : 'Calendar link'}
        </T>
        <T muted style={{ fontSize: 12 }} numberOfLines={2}>
          {cal.icalUrl ? `Connected by link from ${linkHint(cal.icalUrl)}` : 'Connected by link'}
        </T>
      </View>
      <ActionButton label="Remove" a11y="Remove calendar link" onPress={() => disconnectCalendar()} />
    </View>
  );
}

const STEPS = [
  'On a computer, open calendar.google.com (the phone app doesn’t show this setting).',
  'Click the gear button at the top right, then Settings.',
  'On the left, under “Settings for my calendars”, click the calendar your shoots are in.',
  'Click “Integrate calendar”.',
  'Find “Secret address in iCal format” and click the copy button beside it.',
  'Send it to yourself (in an email or note), then copy it on your phone and paste it above.',
];

function LinkForm() {
  const t = useTheme();
  const cal = useCalendar();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const go = async () => {
    setError(null);
    setError(await connectIcal(text));
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        <CalendarIcon size={28} color={t.text} />
        <View style={{ flex: 1, gap: 2 }}>
          <T w="semibold" style={{ fontSize: 14 }}>
            Calendar link
          </T>
          <T muted style={{ fontSize: 12, lineHeight: 17 }}>
            Paste your calendar’s private iCal link. The app only reads it, and keeps it on this device.
          </T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={go}
          placeholder="https://calendar.google.com/…/basic.ics"
          placeholderTextColor={t.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          accessibilityLabel="Calendar link"
          style={[styles.input, { color: t.text, borderColor: t.border, backgroundColor: t.dark ? 'rgba(255,255,255,0.06)' : '#ffffff' }]}
        />
        {cal.busy ? (
          <ActivityIndicator color={t.accent} style={{ width: 80 }} />
        ) : (
          <ActionButton label="Connect" primary disabled={!text.trim()} a11y="Connect calendar link" onPress={go} />
        )}
      </View>
      {error && <T style={{ fontSize: 13, lineHeight: 18, color: t.dark ? '#ff8a80' : '#b3261e' }}>{error}</T>}
      <Pressable onPress={() => setHelp(!help)} accessibilityRole="button" accessibilityState={{ expanded: help }} style={[styles.row, { minHeight: 36, gap: 6 }]}>
        <T w="semibold" style={{ fontSize: 13, color: t.accent }}>
          How to find your Google Calendar link
        </T>
        <View style={{ transform: [{ rotate: help ? '90deg' : '0deg' }] }}>
          <ChevronIcon size={14} color={t.accent} />
        </View>
      </Pressable>
      {help && (
        <View style={{ gap: 6 }}>
          {STEPS.map((s, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8 }}>
              <T w="semibold" style={{ fontSize: 13, width: 16 }}>
                {i + 1}.
              </T>
              <T style={{ flex: 1, fontSize: 13, lineHeight: 18 }}>{s}</T>
            </View>
          ))}
          <T muted style={{ fontSize: 12, lineHeight: 17 }}>
            Keep this link private: anyone who has it can see that calendar. If it is ever shared by mistake, press Reset beside it in Google Calendar and paste the new one here. New or changed events can take a few hours to show, because Google updates the link a few times a day.
          </T>
        </View>
      )}
    </View>
  );
}

/** "Google Calendar · Connected  [Disconnect]" row (Google sign-in). */
export function GoogleCalendarRow() {
  const t = useTheme();
  const cal = useCalendar();
  const on = cal.connected;
  const sub = on ? (cal.email ? `Connected · ${cal.email}` : 'Connected') : 'Or sign in with Google';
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
        <ActionButton
          label={on ? 'Disconnect' : 'Connect'}
          primary={!on}
          a11y={on ? 'Disconnect Google Calendar' : 'Connect Google Calendar'}
          onPress={() => (on ? disconnectCalendar() : connectCalendar())}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  button: { minHeight: 40, paddingHorizontal: 14, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14, fontFamily: 'Inter_400Regular' },
});
