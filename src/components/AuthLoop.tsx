import React, { useCallback, useEffect, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Burst } from './motion';
import ProgressRing from './ProgressRing';
import { Colors } from '../theme/colors';

const SPRING = { damping: 18, stiffness: 170 };

interface AuthLoopProps {
  size: number;
  /** Wie weit das Formular ausgefüllt ist (0 bis 100). */
  progress: number;
  /** Blickrichtung des Punktes beim Tippen, je -1 bis 1. Ohne Wert folgt er der Maus. */
  look: { x: number; y: number } | null;
  /** Beim verdeckten Passwort schließt sich das Auge. */
  closed: boolean;
  busy: boolean;
  /** Jede neue Nummer lässt das Logo den Kopf schütteln. */
  shake: number;
  /** Jede neue Nummer feiert den geschlossenen Ring. */
  celebrate: number;
  /** Antippen: Der Punkt hüpft und führt zum nächsten offenen Feld. */
  onPoke: () => void;
}

/** Das Logo als Begleiter der Anmeldung. */
export default function AuthLoop({ size, progress, look, closed, busy, shake, celebrate, onPoke }: AuthLoopProps) {
  const reduced = useReducedMotion();
  const ref = useRef<View>(null);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lid = useSharedValue(1);
  const spin = useSharedValue(0);
  const nod = useSharedValue(0);
  const pop = useSharedValue(1);
  const dot = size * 0.25;
  const reach = size * 0.13;

  const lookX = look?.x;
  const lookY = look?.y;

  useEffect(() => {
    if (lookX !== undefined && lookY !== undefined) {
      x.value = withSpring(lookX * reach, SPRING);
      y.value = withSpring(lookY * reach, SPRING);
      return undefined;
    }
    x.value = withSpring(0, SPRING);
    y.value = withSpring(0, SPRING);
    if (Platform.OS !== 'web' || reduced) return undefined;

    const follow = (event: PointerEvent) => {
      const box = (ref.current as unknown as HTMLElement | null)?.getBoundingClientRect();
      if (!box) return;
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const strength = Math.min(distance / 160, 1) * reach;
      x.value = withSpring((dx / distance) * strength, SPRING);
      y.value = withSpring((dy / distance) * strength, SPRING);
    };
    window.addEventListener('pointermove', follow);
    return () => window.removeEventListener('pointermove', follow);
  }, [lookX, lookY, reach, reduced, x, y]);

  useEffect(() => {
    lid.value = withTiming(closed ? 0.16 : 1, { duration: 180, easing: Easing.out(Easing.quad) });
  }, [closed, lid]);

  useEffect(() => {
    spin.value = busy
      ? withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1)
      : withTiming(0, { duration: 1 });
  }, [busy, spin]);

  useEffect(() => {
    if (shake === 0) return;
    nod.value = withSequence(
      ...[-1, 1, -0.7, 0.5, 0].map((step) => withTiming(step, { duration: 75 }))
    );
  }, [nod, shake]);

  const hop = useCallback(() => {
    if (reduced) return;
    pop.value = withSequence(
      withTiming(0.72, { duration: 90 }),
      withSpring(1, { damping: 7, stiffness: 260, mass: 0.7 })
    );
  }, [pop, reduced]);

  useEffect(() => {
    if (celebrate > 0) hop();
  }, [celebrate, hop]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: nod.value * 12 }] }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: pop.value }, { scaleY: lid.value }],
  }));

  return (
    <Animated.View style={[{ width: size, height: size }, shakeStyle]}>
      <Burst run={celebrate} radius={size / 2} />
      {/* Nur eine Abkürzung für Maus und Finger, mit der Tastatur führt Tab ohnehin durch die Felder */}
      <Pressable
        ref={ref}
        style={StyleSheet.absoluteFill}
        onPress={() => {
          hop();
          onPoke();
        }}
        tabIndex={-1}
        accessible={false}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <Animated.View style={spinStyle}>
          <ProgressRing progress={progress} size={size} strokeWidth={size * 0.18} duration={450} />
        </Animated.View>
        <View style={styles.center}>
          <Animated.View
            style={[{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: Colors.brandGreen }, dotStyle]}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
});
