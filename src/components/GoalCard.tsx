import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  Easing,
  FadeInDown,
  LinearTransition,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { PressableScale } from './motion';
import type { GoalWithEntry } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows } from '../theme/colors';

const BOUNCE = { damping: 9, stiffness: 240, mass: 0.6 };

export default function GoalCard({ goal, onToggle, onEdit }: {
  goal: GoalWithEntry;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const done = useSharedValue(goal.completed ? 1 : 0);
  const check = useSharedValue(goal.completed ? 1 : 0);
  const icon = useSharedValue(1);
  const wave = useSharedValue(1);
  const previous = useRef(goal.completed);

  useEffect(() => {
    if (previous.current === goal.completed) return;
    previous.current = goal.completed;
    done.value = withTiming(goal.completed ? 1 : 0, { duration: 260 });
    check.value = goal.completed ? withSpring(1, BOUNCE) : withTiming(0, { duration: 140 });
    if (goal.completed) {
      icon.value = withSequence(withTiming(1.22, { duration: 130 }), withSpring(1, BOUNCE));
      wave.value = 0;
      wave.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    }
  }, [check, done, goal.completed, icon, wave]);

  const cardStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], [Colors.surfaceContainerLowest, '#eef6e6']),
  }));
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], ['rgba(7, 120, 75, 0)', Colors.brandDeepGreen]),
    borderColor: interpolateColor(done.value, [0, 1], [Colors.outlineVariant, Colors.brandDeepGreen]),
  }));
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: check.value }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: icon.value }] }));
  const waveStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - wave.value),
    transform: [{ scale: 1 + 1.3 * wave.value }],
  }));

  return (
    <Animated.View entering={FadeInDown.duration(260)} layout={LinearTransition.duration(220)} style={[styles.card, cardStyle]}>
      <PressableScale
        style={styles.touchable}
        scaleTo={0.97}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`${goal.title} ${goal.completed ? 'als offen markieren' : 'abhaken'}`}
      >
        <Animated.View style={[styles.icon, { backgroundColor: `${goal.color}18` }, iconStyle]}>
          <MaterialCommunityIcons name={goal.icon as any} size={22} color={goal.color} />
        </Animated.View>
        <View style={styles.info}>
          <Text style={[styles.title, goal.completed && styles.titleDone]}>{goal.title}</Text>
          <View style={styles.meta}>
            {goal.category ? <Text style={styles.category}>{goal.category}</Text> : null}
            <Text style={styles.state}>{goal.completed ? 'Erledigt' : 'Offen'}</Text>
          </View>
        </View>
        <View>
          <Animated.View style={[styles.wave, waveStyle]} />
          <Animated.View style={[styles.checkbox, boxStyle]}>
            <Animated.View style={checkStyle}>
              <MaterialCommunityIcons name="check" size={18} color={Colors.onPrimary} />
            </Animated.View>
          </Animated.View>
        </View>
      </PressableScale>
      <PressableScale
        style={styles.edit}
        scaleTo={0.85}
        onPress={onEdit}
        accessibilityRole="button"
        accessibilityLabel={`${goal.title} bearbeiten`}
      >
        <MaterialCommunityIcons name="pencil-outline" size={19} color={Colors.outline} />
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radii.lg,
    padding: 14,
    paddingRight: 6,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  touchable: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, minWidth: 0 },
  title: { fontSize: FontSizes.bodyMd, fontWeight: '700', color: Colors.onSurface, lineHeight: 23 },
  titleDone: { textDecorationLine: 'line-through', color: Colors.onSurfaceVariant },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  category: { fontSize: FontSizes.labelSm, fontWeight: '700', color: Colors.primary },
  state: { fontSize: FontSizes.labelSm, fontWeight: '700', color: Colors.outline },
  checkbox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wave: { ...StyleSheet.absoluteFillObject, borderRadius: 16, backgroundColor: Colors.brandGreen },
  edit: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
});
