import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '../theme/colors';
import { loopPath } from '../utils/loopPath';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const HEAD = 40;

interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  duration?: number;
}

/** Fortschrittsring. Bei 100 % läuft der Kopf ins eigene Ende und der Ring wird zum FocusLoop-Zeichen. */
export default function ProgressRing({
  progress,
  size = 220,
  strokeWidth = 12,
  color = Colors.brandDeepGreen,
  trackColor = Colors.ringTrack,
  duration = 900,
}: ProgressRingProps) {
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const clamped = Math.max(0, Math.min(progress, 100));
  const complete = clamped >= 100;
  const animatedProgress = useSharedValue(0);
  const closed = useSharedValue(0);
  const turn = useSharedValue(0);

  useEffect(() => {
    animatedProgress.value = withTiming(clamped, { duration, easing: Easing.out(Easing.cubic) });
    if (complete) {
      closed.value = withDelay(duration, withTiming(1, { duration: 1 }));
      turn.value = withDelay(duration, withTiming(1, { duration: 650, easing: Easing.out(Easing.back(1.6)) }));
    } else {
      closed.value = withTiming(0, { duration: 1 });
      turn.value = withTiming(0, { duration: 1 });
    }
  }, [animatedProgress, clamped, closed, complete, duration, turn]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference - (circumference * animatedProgress.value) / 100,
  }));
  const openStyle = useAnimatedStyle(() => ({ opacity: 1 - closed.value }));
  const closedStyle = useAnimatedStyle(() => ({
    opacity: closed.value,
    transform: [{ rotate: `${(turn.value - 1) * HEAD}deg` }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={openStyle}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle cx={center} cy={center} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
          {clamped > 0 ? (
            <AnimatedCircle
              cx={center}
              cy={center}
              r={radius}
              stroke={color}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={circumference}
              animatedProps={animatedProps}
              strokeLinecap="round"
              transform={`rotate(-90 ${center} ${center})`}
            />
          ) : null}
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, closedStyle]} pointerEvents="none">
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Path d={loopPath(center, radius, strokeWidth, HEAD, strokeWidth * 0.36)} fill={color} />
        </Svg>
      </Animated.View>
    </View>
  );
}
