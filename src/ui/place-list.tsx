import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';

import type { SavedLocation } from '@/lib/types';

import { ChevronIcon, GripIcon, HeartIcon, PinIcon } from './icons';
import { T } from './text';
import { useTheme, RADIUS } from './theme';

const ROW = 52;
const GAP = 6;
const STEP = ROW + GAP;

interface Props {
  places: SavedLocation[];
  editing: boolean;
  onMove: (from: number, to: number) => void;
  onRemove: (id: string) => void;
  /** The filled heart: tap it to take the place off My locations (Neil, 2026-12-10). */
  onUnsave: (id: string) => void;
  /** Called while a row is being dragged, so the page can stop scrolling. */
  onDragging: (dragging: boolean) => void;
}

/** My places: names only. Tap to open; in Edit mode drag the handle to reorder, or Remove. */
export function PlaceList({ places, editing, onMove, onRemove, onUnsave, onDragging }: Props) {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dy = useRef(new Animated.Value(0)).current;

  const offsetFor = (i: number) => {
    if (!drag || i === drag.from) return 0;
    if (drag.from < i && i <= drag.to) return -STEP;
    if (drag.to <= i && i < drag.from) return STEP;
    return 0;
  };

  return (
    <View style={{ gap: GAP }}>
      {places.map((p, i) => (
        <Row
          key={p.id}
          place={p}
          index={i}
          count={places.length}
          editing={editing}
          dragging={drag?.from === i}
          dy={dy}
          offset={offsetFor(i)}
          onDragStart={() => {
            onDragging(true);
            setDrag({ from: i, to: i });
          }}
          onDragTo={(to) => setDrag((d) => (d && d.to !== to ? { ...d, to } : d))}
          onDragEnd={(to) => {
            dy.setValue(0);
            setDrag(null);
            onDragging(false);
            if (to !== i) onMove(i, to);
          }}
          onMove={onMove}
          onRemove={() => onRemove(p.id)}
          onUnsave={() => onUnsave(p.id)}
        />
      ))}
    </View>
  );
}

interface RowProps {
  place: SavedLocation;
  index: number;
  count: number;
  editing: boolean;
  dragging: boolean;
  dy: Animated.Value;
  offset: number;
  onDragStart: () => void;
  onDragTo: (to: number) => void;
  onDragEnd: (to: number) => void;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
  onUnsave: () => void;
}

function Row(props: RowProps) {
  const { place, index, count, editing, dragging, dy, offset, onMove, onRemove, onUnsave } = props;
  const t = useTheme();
  const latest = useRef(props);
  latest.current = props;

  // Rows slide out of the way of the one being dragged.
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(shift, { toValue: offset, duration: 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [offset, shift]);
  useEffect(() => {
    shift.setValue(0);
  }, [index, shift]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onDragStart(),
      onPanResponderMove: (_, g) => {
        const { index: i, count: n } = latest.current;
        const clamped = Math.max(-i * STEP, Math.min((n - 1 - i) * STEP, g.dy));
        latest.current.dy.setValue(clamped);
        latest.current.onDragTo(Math.round(i + clamped / STEP));
      },
      onPanResponderRelease: (_, g) => {
        const { index: i, count: n } = latest.current;
        latest.current.onDragEnd(Math.max(0, Math.min(n - 1, Math.round(i + g.dy / STEP))));
      },
      onPanResponderTerminate: () => latest.current.onDragEnd(latest.current.index),
    }),
  ).current;

  const rowStyle = [
    styles.row,
    {
      backgroundColor: dragging ? t.cardSolid : t.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.border,
      borderRadius: RADIUS.card,
      zIndex: dragging ? 10 : 0,
      transform: [{ translateY: dragging ? dy : shift }],
    },
    dragging && styles.lifted,
  ];

  if (!editing) {
    return (
      <Animated.View style={rowStyle}>
        <Pressable
          onPress={() => router.push(`/place/${place.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${place.name}, open forecast`}
          style={styles.inner}>
          <PinIcon size={18} color={t.muted} />
          <T w="semibold" style={styles.name} numberOfLines={1}>
            {place.name}
          </T>
          <Pressable
            onPress={onUnsave}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${place.name} from My locations`}
            style={styles.heart}>
            <HeartIcon size={22} color={t.muted} filled />
          </Pressable>
          <ChevronIcon size={16} color={t.muted} />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={rowStyle}>
      <View style={styles.inner}>
        <View
          {...pan.panHandlers}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Drag to reorder ${place.name}`}
          accessibilityActions={[
            { name: 'increment', label: 'Move down' },
            { name: 'decrement', label: 'Move up' },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'decrement') onMove(index, index - 1);
            if (e.nativeEvent.actionName === 'increment') onMove(index, index + 1);
          }}
          style={[styles.grip, Platform.OS === 'web' && ({ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' } as object)]}>
          <GripIcon size={18} color={t.muted} />
        </View>
        <T w="semibold" style={styles.name} numberOfLines={1}>
          {place.name}
        </T>
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${place.name}`} style={styles.remove}>
          <T w="semibold" style={{ fontSize: 12, color: '#ffffff' }}>
            Remove
          </T>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: 8, height: ROW },
  lifted: { shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  inner: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  name: { flex: 1, fontSize: 15 },
  grip: { width: 36, height: ROW, alignItems: 'center', justifyContent: 'center', marginLeft: -6, userSelect: 'none' },
  heart: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: -4 },
  remove: { minHeight: 36, paddingHorizontal: 12, borderRadius: 8, backgroundColor: '#c8352e', alignItems: 'center', justifyContent: 'center' },
});
