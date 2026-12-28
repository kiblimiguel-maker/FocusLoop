import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { tick } from '../lib/haptics';
import { Colors } from '../theme/colors';
import { dropIndex, moveItem } from '../utils/order';

const SETTLE_MS = 180;

interface Drag {
  id: string;
  from: number;
  to: number;
  dy: number;
  settling: boolean;
}

/** Liste, deren Karten sich im Sortiermodus am Griff verschieben lassen. */
export default function SortableList<T extends { id: string; title: string }>({
  items,
  gap,
  sorting,
  onReorder,
  renderItem,
}: {
  items: T[];
  gap: number;
  sorting: boolean;
  onReorder: (ids: string[]) => void;
  renderItem: (item: T, index: number, handle: React.ReactNode) => React.ReactNode;
}) {
  const heights = useRef<Record<string, number>>({});
  const [drag, showDrag] = useState<Drag | null>(null);
  const live = useRef<Drag | null>(null);
  const setDrag = (next: Drag | null) => {
    live.current = next;
    showDrag(next);
  };
  // Gilt vom Loslassen, bis der Speicher dieselbe Reihenfolge liefert
  const [dropped, setDropped] = useState<string[] | null>(null);

  const ids = items.map((item) => item.id);
  const idKey = ids.join();
  useEffect(() => setDropped(null), [idKey]);
  const pending = dropped && dropped.length === ids.length && dropped.every((id) => ids.includes(id)) ? dropped : null;
  const shown = pending ? pending.map((id) => items.find((item) => item.id === id)!) : items;
  const order = shown.map((item) => item.id);
  const sizes = order.map((id) => heights.current[id] ?? 0);

  const commit = (from: number, to: number) => {
    if (from === to) return;
    const next = moveItem(order, from, to);
    setDropped(next);
    onReorder(next);
  };

  const offsetOf = (index: number) => {
    if (!drag) return 0;
    const { from, to } = drag;
    if (index === from) {
      if (!drag.settling) return drag.dy;
      const passed = to > from ? sizes.slice(from + 1, to + 1) : sizes.slice(to, from);
      return Math.sign(to - from) * passed.reduce((sum, height) => sum + height + gap, 0);
    }
    if (index > from && index <= to) return -(sizes[from] + gap);
    if (index < from && index >= to) return sizes[from] + gap;
    return 0;
  };

  const handleFor = (item: T, index: number) => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(2)
      .onStart(() => {
        if (live.current) return;
        tick();
        setDrag({ id: item.id, from: index, to: index, dy: 0, settling: false });
      })
      .onUpdate(({ translationY }) => {
        const current = live.current;
        if (!current || current.settling) return;
        const to = dropIndex(sizes, gap, current.from, translationY);
        if (to !== current.to) tick();
        setDrag({ ...current, to, dy: translationY });
      })
      .onFinalize(() => {
        const current = live.current;
        if (!current || current.settling) return;
        setDrag({ ...current, settling: true });
        setTimeout(() => {
          setDrag(null);
          commit(current.from, current.to);
        }, SETTLE_MS);
      });
    const onKeyDown = (event: any) => {
      const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
      if (!step || index + step < 0 || index + step >= order.length) return;
      event.preventDefault();
      commit(index, index + step);
    };

    return (
      <GestureDetector gesture={pan} touchAction="none">
        <View
          style={styles.handle}
          accessible
          focusable
          accessibilityRole="button"
          accessibilityLabel={`${item.title} verschieben`}
          {...(Platform.OS === 'web' ? ({ onKeyDown, tabIndex: 0 } as any) : null)}
        >
          <MaterialCommunityIcons name="drag-horizontal-variant" size={24} color={Colors.outline} />
        </View>
      </GestureDetector>
    );
  };

  return (
    <View style={{ gap }}>
      {shown.map((item, index) => {
        const held = drag?.id === item.id;
        return (
          <View
            key={item.id}
            onLayout={(event) => {
              heights.current[item.id] = event.nativeEvent.layout.height;
            }}
            style={[
              { transform: [{ translateY: offsetOf(index) }, { scale: held && !drag.settling ? 1.03 : 1 }] },
              held && styles.held,
              Platform.OS === 'web' &&
                ({
                  transitionProperty: 'transform',
                  transitionDuration: !drag || (held && !drag.settling) ? '0ms' : `${SETTLE_MS}ms`,
                } as any),
            ]}
          >
            {renderItem(item, index, sorting ? handleFor(item, index) : null)}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  handle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'grab' } as any) : null),
  },
  held: { zIndex: 2 },
});
