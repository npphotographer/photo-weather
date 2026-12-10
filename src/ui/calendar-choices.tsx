import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { setCalendarFilter, setCalendarSelected, useCalendar } from './calendar-store';
import { CheckIcon } from './icons';
import { FONT, T } from './text';
import { useTheme } from './theme';

/**
 * Which calendars hold shoots, and the optional word shoot titles start with. On My shoots, under
 * the calendar connection (moved out of Settings, Neil 2026-12-10).
 */
export function CalendarChoices() {
  const t = useTheme();
  const cal = useCalendar();
  const [word, setWord] = useState(cal.filter);
  return (
    <View style={{ gap: 4, paddingLeft: 0, paddingTop: 8 }}>
      <T muted style={{ fontSize: 12, lineHeight: 17 }}>
        {cal.source === 'google'
          ? 'Tick the calendars that hold your shoots. Events with a location become bookings, named by their title.'
          : 'Events with a location become bookings, named by their title.'}
      </T>
      {cal.source === 'google' && cal.calendars.length === 0 && (
        <T muted style={{ fontSize: 12, paddingVertical: 6 }}>
          {cal.busy ? 'Reading your calendars…' : 'No calendars found yet. Tap Refresh below.'}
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 15, fontFamily: FONT.regular },
});
