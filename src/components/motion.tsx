import React, { useEffect, useRef, useState } from 'react';
import {
  DimensionValue,
  LayoutRectangle,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '../theme/colors';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const SNAPPY = { damping: 16, stiffness: 260, mass: 0.7 };

/** Knopf, der beim Drücken spürbar nachgibt. */
export function PressableScale({
  style,
  scaleTo = 0.95,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number }) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        scale.value = withTiming(scaleTo, { duration: 90 });
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.value = withSpring(1, SNAPPY);
        onPressOut?.(event);
      }}
      style={[style, animated]}
    />
  );
}

/** Zahl, die zum neuen Wert hochzählt. */
export function CountUp({
  value,
  suffix = '',
  duration = 800,
  style,
}: {
  value: number;
  suffix?: string;
  duration?: number;
  style?: StyleProp<TextStyle>;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const current = useRef(shown);

  useEffect(() => {
    const from = current.current;
    if (reduced || from === value) {
      current.current = value;
      setShown(value);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(Math.max((now - start) / duration, 0), 1);
      current.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setShown(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [duration, reduced, value]);

  return <Text style={style}>{shown}{suffix}</Text>;
}

/** Federt kurz, wenn sich `value` ändert (nicht beim ersten Anzeigen). */
export function Bump({ value, children, style }: {
  value: string | number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const scale = useSharedValue(1);
  const previous = useRef(value);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    if (previous.current === value) return;
    previous.current = value;
    scale.value = withSequence(withTiming(1.12, { duration: 120 }), withSpring(1, SNAPPY));
  }, [scale, value]);

  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** Balken, der auf seinen Prozentwert wächst. */
export function GrowBar({ percent, vertical = false, delay = 0, style }: {
  percent: number;
  vertical?: boolean;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const size = useSharedValue(0);
  useEffect(() => {
    size.value = withDelay(delay, withTiming(percent, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [delay, percent, size]);
  const animated = useAnimatedStyle(() => {
    const length = `${size.value}%` as DimensionValue;
    return vertical ? { height: length } : { width: length };
  });
  return <Animated.View style={[style, animated as any]} />;
}

/** Erscheint mit kleinem Versatz, sobald `shown` gesetzt ist. */
export function PopIn({ shown, delay = 0, style, children }: {
  shown: boolean;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = shown
      ? withDelay(delay, withTiming(1, { duration: 320, easing: Easing.out(Easing.back(1.5)) }))
      : withTiming(0, { duration: 1 });
  }, [delay, shown, t]);
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(t.value, 1),
    transform: [{ scale: 0.6 + 0.4 * t.value }],
  }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** Hintergrund, der zur aktiven Auswahl gleitet. */
export function SlidingHighlight({ target, style }: {
  target?: LayoutRectangle;
  style?: StyleProp<ViewStyle>;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!target) {
      opacity.value = withTiming(0, { duration: 120 });
      return;
    }
    const jump = opacity.value === 0;
    const move = (value: number) => (jump ? value : withSpring(value, { damping: 20, stiffness: 240, mass: 0.8 }));
    x.value = move(target.x);
    y.value = move(target.y);
    width.value = move(target.width);
    height.value = move(target.height);
    opacity.value = withTiming(1, { duration: jump ? 1 : 120 });
  }, [height, opacity, target, width, x, y]);

  const animated = useAnimatedStyle(() => ({
    opacity: opacity.value,
    width: width.value,
    height: height.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.highlight, style, animated]} />;
}

export function useLayouts() {
  const [layouts, setLayouts] = useState<Record<string, LayoutRectangle>>({});
  const measure = (key: string) => (event: { nativeEvent: { layout: LayoutRectangle } }) => {
    const { x, y, width, height } = event.nativeEvent.layout;
    setLayouts((all) => {
      const old = all[key];
      if (old && old.x === x && old.y === y && old.width === width && old.height === height) return all;
      return { ...all, [key]: { x, y, width, height } };
    });
  };
  return [layouts, measure] as const;
}

const BURST_COLORS = [Colors.brandGlow, Colors.brandGreen, Colors.brandDeepGreen, Colors.surfaceBright];
const BURST_COUNT = 18;

function Particle({ index, radius }: { index: number; radius: number }) {
  const t = useSharedValue(0);
  const angle = (index / BURST_COUNT) * 2 * Math.PI + (index % 3) * 0.12;
  const reach = radius * (0.32 + (index % 4) * 0.11);
  const size = 7 + (index % 3) * 4;
  useEffect(() => {
    t.value = withTiming(1, { duration: 850 + (index % 4) * 90, easing: Easing.out(Easing.cubic) });
  }, [index, t]);
  const animated = useAnimatedStyle(() => {
    const distance = radius + reach * t.value;
    return {
      opacity: t.value === 0 ? 0 : 1 - t.value ** 3,
      transform: [
        { translateX: Math.cos(angle) * distance },
        { translateY: Math.sin(angle) * distance },
        { scale: 1 - 0.5 * t.value },
      ],
    };
  });
  const color = BURST_COLORS[index % BURST_COLORS.length];
  const hollow = index % 3 === 0;
  return (
    <Animated.View
      style={[
        styles.particle,
        { width: size, height: size, borderRadius: size / 2, marginLeft: -size / 2, marginTop: -size / 2 },
        hollow ? { borderWidth: 3, borderColor: color } : { backgroundColor: color },
        animated,
      ]}
    />
  );
}

/** Kleine Feier rund um den Ring. Jede neue `run`-Nummer startet sie einmal. */
export function Burst({ run, radius }: { run: number; radius: number }) {
  const reduced = useReducedMotion();
  if (run === 0 || reduced) return null;
  return (
    <View key={run} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: BURST_COUNT }, (_, index) => (
        <Particle key={index} index={index} radius={radius} />
      ))}
    </View>
  );
}

/** Wahr, solange der Tab offen ist, damit sich Diagramme bei jedem Besuch neu aufbauen. */
export function useVisible() {
  const focused = useIsFocused();
  const [visible, setVisible] = useState(focused);
  useEffect(() => {
    if (focused) {
      setVisible(true);
      return undefined;
    }
    const timer = setTimeout(() => setVisible(false), 350);
    return () => clearTimeout(timer);
  }, [focused]);
  return visible;
}

const styles = StyleSheet.create({
  highlight: { position: 'absolute', left: 0, top: 0 },
  particle: { position: 'absolute', left: '50%', top: '50%' },
});
