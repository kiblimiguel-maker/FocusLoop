import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  FadeInDown,
  LinearTransition,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { PressableScale, markDrag } from './motion';
import { tick } from '../lib/haptics';
import type { GoalWithEntry } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows } from '../theme/colors';

const BOUNCE = { damping: 9, stiffness: 240, mass: 0.6 };
const SWIPE_COMMIT = 88;
const BOX = 34;
const BOX_RADIUS = 15.5;
const BOX_LENGTH = 2 * Math.PI * BOX_RADIUS;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export default function GoalCard({
  goal,
  index = 0,
  peek = false,
  handle,
  onStep,
  onEdit,
  onDelete,
  onLongPress,
}: {
  goal: GoalWithEntry;
  index?: number;
  /** Zeigt einmal kurz, dass sich die Karte wischen lässt. */
  peek?: boolean;
  /** Griff im Sortiermodus. Solange er da ist, sind Antippen und Wischen aus. */
  handle?: React.ReactNode;
  onStep: (step?: 1 | -1) => void;
  onEdit: () => void;
  onDelete: () => void;
  onLongPress?: () => void;
}) {
  const target = Math.max(1, goal.target_count);
  const count = goal.completed ? target : Math.min(goal.current_count, target - 1);
  const counting = target > 1;
  const sorting = Boolean(handle);

  const done = useSharedValue(goal.completed ? 1 : 0);
  const check = useSharedValue(goal.completed ? 1 : 0);
  const part = useSharedValue(count / target);
  const icon = useSharedValue(1);
  const wave = useSharedValue(1);
  const x = useSharedValue(0);
  const armed = useSharedValue(0);
  const previous = useRef({ completed: goal.completed, count });
  const ready = useRef(false);

  useEffect(() => {
    const before = previous.current;
    if (before.completed === goal.completed && before.count === count) return;
    previous.current = { completed: goal.completed, count };
    part.value = withTiming(count / target, { duration: 320, easing: Easing.out(Easing.cubic) });
    if (count > before.count) {
      icon.value = withSequence(withTiming(goal.completed ? 1.22 : 1.1, { duration: 130 }), withSpring(1, BOUNCE));
    }
    if (before.completed === goal.completed) return;
    done.value = withTiming(goal.completed ? 1 : 0, { duration: 260 });
    check.value = goal.completed ? withSpring(1, BOUNCE) : withTiming(0, { duration: 140 });
    if (goal.completed) {
      wave.value = 0;
      wave.value = withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) });
    }
  }, [check, count, done, goal.completed, icon, part, target, wave]);

  useEffect(() => {
    if (!peek) return;
    x.value = withDelay(
      900,
      withSequence(
        withTiming(46, { duration: 260, easing: Easing.out(Easing.cubic) }),
        withDelay(260, withTiming(-46, { duration: 380, easing: Easing.inOut(Easing.cubic) })),
        withDelay(260, withSpring(0, { damping: 15, stiffness: 180 }))
      )
    );
  }, [peek, x]);

  const swipe = Gesture.Pan()
    .runOnJS(true)
    .enabled(!sorting)
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onStart(() => {
      ready.current = false;
    })
    .onUpdate(({ translationX }) => {
      markDrag();
      // Hinter dem Auslösepunkt wird die Karte zäher
      const over = Math.max(0, Math.abs(translationX) - SWIPE_COMMIT);
      x.value = Math.sign(translationX) * (Math.min(Math.abs(translationX), SWIPE_COMMIT) + over * 0.35);
      const now = Math.abs(translationX) >= SWIPE_COMMIT;
      if (now === ready.current) return;
      ready.current = now;
      armed.value = withSpring(now ? 1 : 0, BOUNCE);
      if (now) tick();
    })
    .onEnd(({ translationX }) => {
      markDrag();
      if (!ready.current) return;
      if (translationX > 0) {
        onStep();
        return;
      }
      x.value = withTiming(-900, { duration: 240, easing: Easing.in(Easing.quad) });
      setTimeout(onDelete, 200);
    })
    .onFinalize(({ translationX }) => {
      if (!(ready.current && translationX < 0)) x.value = withSpring(0, { damping: 18, stiffness: 240, mass: 0.7 });
      ready.current = false;
      armed.value = withTiming(0, { duration: 160 });
    });

  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const rightActionStyle = useAnimatedStyle(() => ({ opacity: x.value > 1 ? 1 : 0 }));
  const leftActionStyle = useAnimatedStyle(() => ({ opacity: x.value < -1 ? 1 : 0 }));
  const actionIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.7 + 0.3 * Math.min(Math.abs(x.value) / SWIPE_COMMIT, 1) + 0.25 * armed.value }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], [Colors.surfaceContainerLowest, '#eef6e6']),
  }));
  const boxStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(done.value, [0, 1], ['rgba(7, 120, 75, 0)', Colors.brandDeepGreen]),
    borderColor: interpolateColor(done.value, [0, 1], [Colors.outlineVariant, Colors.brandDeepGreen]),
  }));
  const checkStyle = useAnimatedStyle(() => ({ transform: [{ scale: check.value }] }));
  const countStyle = useAnimatedStyle(() => ({ opacity: 1 - done.value }));
  const partProps = useAnimatedProps(() => ({ strokeDashoffset: BOX_LENGTH * (1 - part.value) }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: icon.value }] }));
  const waveStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - wave.value),
    transform: [{ scale: 1 + 1.3 * wave.value }],
  }));

  const pressLabel = goal.completed
    ? `${goal.title} als offen markieren`
    : counting
      ? `${goal.title} weiterzählen, ${count} von ${target}`
      : `${goal.title} abhaken`;

  return (
    <Animated.View
      entering={FadeInDown.duration(260).delay(Math.min(index, 8) * 45)}
      layout={LinearTransition.duration(220)}
    >
      <Animated.View style={[styles.action, styles.actionDone, rightActionStyle]} pointerEvents="none">
        <Animated.View style={actionIconStyle}>
          <MaterialCommunityIcons
            name={goal.completed ? 'undo-variant' : counting ? 'plus' : 'check'}
            size={26}
            color={Colors.onPrimary}
          />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.action, styles.actionDelete, leftActionStyle]} pointerEvents="none">
        <Animated.View style={actionIconStyle}>
          <MaterialCommunityIcons name="delete-outline" size={26} color={Colors.onPrimary} />
        </Animated.View>
      </Animated.View>

      <GestureDetector gesture={swipe} touchAction="pan-y">
        <Animated.View style={[styles.card, cardStyle, slideStyle]}>
          <PressableScale
            style={styles.touchable}
            scaleTo={0.97}
            disabled={sorting}
            onPress={() => onStep()}
            onLongPress={onLongPress}
            accessibilityRole="button"
            accessibilityLabel={pressLabel}
          >
            <Animated.View style={[styles.icon, { backgroundColor: `${goal.color}18` }, iconStyle]}>
              <MaterialCommunityIcons name={goal.icon as any} size={22} color={goal.color} />
            </Animated.View>
            <View style={styles.info}>
              <Text style={[styles.title, goal.completed && styles.titleDone]}>{goal.title}</Text>
              <View style={styles.meta}>
                {goal.category ? <Text style={styles.category}>{goal.category}</Text> : null}
                <Text style={styles.state}>
                  {goal.completed ? 'Erledigt' : counting ? `${count} von ${target}` : 'Offen'}
                </Text>
              </View>
            </View>
            {sorting ? null : (
              <View>
                <Animated.View style={[styles.wave, waveStyle]} />
                <Animated.View style={[styles.checkbox, boxStyle]}>
                  <Animated.View style={checkStyle}>
                    <MaterialCommunityIcons name="check" size={18} color={Colors.onPrimary} />
                  </Animated.View>
                </Animated.View>
                {counting ? (
                  <Animated.View style={[styles.counter, countStyle]} pointerEvents="none">
                    <Svg width={BOX} height={BOX} style={StyleSheet.absoluteFill}>
                      <AnimatedCircle
                        cx={BOX / 2}
                        cy={BOX / 2}
                        r={BOX_RADIUS}
                        stroke={Colors.brandDeepGreen}
                        strokeWidth={3}
                        fill="none"
                        strokeLinecap={count > 0 ? 'round' : 'butt'}
                        strokeDasharray={BOX_LENGTH}
                        animatedProps={partProps}
                        transform={`rotate(-90 ${BOX / 2} ${BOX / 2})`}
                      />
                    </Svg>
                    <MaterialCommunityIcons name="plus" size={17} color={Colors.brandDeepGreen} />
                  </Animated.View>
                ) : null}
              </View>
            )}
          </PressableScale>
          {handle ?? (
            <>
              {counting && count > 0 && !goal.completed ? (
                <PressableScale
                  style={styles.edit}
                  scaleTo={0.85}
                  onPress={() => onStep(-1)}
                  accessibilityRole="button"
                  accessibilityLabel={`${goal.title} eins zurück`}
                >
                  <MaterialCommunityIcons name="minus" size={19} color={Colors.outline} />
                </PressableScale>
              ) : null}
              <PressableScale
                style={styles.edit}
                scaleTo={0.85}
                onPress={onEdit}
                accessibilityRole="button"
                accessibilityLabel={`${goal.title} bearbeiten`}
              >
                <MaterialCommunityIcons name="pencil-outline" size={19} color={Colors.outline} />
              </PressableScale>
            </>
          )}
        </Animated.View>
      </GestureDetector>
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
  action: {
    ...StyleSheet.absoluteFillObject,
    margin: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: 26,
    justifyContent: 'center',
  },
  actionDone: { backgroundColor: Colors.brandDeepGreen, alignItems: 'flex-start' },
  actionDelete: { backgroundColor: '#94464b', alignItems: 'flex-end' },
  touchable: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, minWidth: 0 },
  title: { fontSize: FontSizes.bodyMd, fontWeight: '700', color: Colors.onSurface, lineHeight: 23 },
  titleDone: { textDecorationLine: 'line-through', color: Colors.onSurfaceVariant },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  category: { fontSize: FontSizes.labelSm, fontWeight: '700', color: Colors.primary },
  state: { fontSize: FontSizes.labelSm, fontWeight: '700', color: Colors.outline },
  checkbox: {
    width: BOX,
    height: BOX,
    borderRadius: BOX / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  wave: { ...StyleSheet.absoluteFillObject, borderRadius: BOX / 2, backgroundColor: Colors.brandGreen },
  edit: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
});
