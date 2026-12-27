import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import ProgressRing from './ProgressRing';
import { Colors } from '../theme/colors';

const DRAW = 520;

/** Das Logo zeichnet sich, schließt sich und dreht sich, bis geladen ist. */
export default function LoopLoader({ size = 96 }: { size?: number }) {
  const spin = useSharedValue(0);
  const pulse = useSharedValue(0);
  const dot = size * 0.24;

  useEffect(() => {
    pulse.value = withSequence(
      withTiming(1, { duration: 260, easing: Easing.out(Easing.back(2)) }),
      withRepeat(withTiming(0.72, { duration: 600, easing: Easing.inOut(Easing.quad) }), -1, true)
    );
    spin.value = withDelay(DRAW + 550, withRepeat(withTiming(1, { duration: 1300, easing: Easing.linear }), -1));
  }, [pulse, spin]);

  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const dotStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <View style={{ width: size, height: size }} accessibilityRole="progressbar" accessibilityLabel="FocusLoop lädt">
      <Animated.View style={spinStyle}>
        <ProgressRing progress={100} size={size} strokeWidth={size * 0.18} duration={DRAW} />
      </Animated.View>
      <View style={styles.center}>
        <Animated.View
          style={[{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: Colors.brandGreen }, dotStyle]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
