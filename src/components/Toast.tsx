import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ToastMessage, useToast } from '../store/useToast';
import { Colors, FontSizes, Radii, Shadows } from '../theme/colors';

const HIDDEN = 90;

function ToastCard({ toast }: { toast: ToastMessage }) {
  const hide = useToast((state) => state.hide);
  const y = useSharedValue(HIDDEN);

  const leave = () => {
    y.value = withTiming(HIDDEN, { duration: 180 });
    return setTimeout(() => hide(toast.id), 180);
  };

  useEffect(() => {
    y.value = withSpring(0, { damping: 17, stiffness: 230, mass: 0.8 });
    const timer = setTimeout(leave, toast.action ? 6000 : 3500);
    return () => clearTimeout(timer);
    // Je Meldung einmal, sie wird über `key` neu erzeugt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const swipeAway = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetY([-8, 8])
    .onUpdate((event) => {
      y.value = Math.max(event.translationY, event.translationY * 0.15);
    })
    .onEnd((event) => {
      if (event.translationY > 24) leave();
      else y.value = withSpring(0);
    });
  const animated = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.max(y.value / HIDDEN, 0), 1),
    transform: [{ translateY: y.value }],
  }));

  return (
    <GestureDetector gesture={swipeAway} touchAction="none">
      <Animated.View style={[styles.card, animated]} accessibilityLiveRegion="polite">
        <MaterialCommunityIcons name={toast.icon as any} size={20} color={Colors.brandGlow} />
        <Text style={styles.text} numberOfLines={2}>
          {toast.text}
        </Text>
        {toast.action ? (
          <Pressable
            style={styles.action}
            accessibilityRole="button"
            onPress={() => {
              toast.action?.run();
              hide(toast.id);
            }}
          >
            <Text style={styles.actionText}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

/** Kurze Meldung am unteren Rand. Nach unten wischen schließt sie. */
export default function Toast({ bottom }: { bottom: number }) {
  const toast = useToast((state) => state.toast);
  if (!toast) return null;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom }]}>
      <ToastCard key={toast.id} toast={toast} />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 16, right: 16, zIndex: 60, alignItems: 'center' },
  card: {
    maxWidth: 440,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 16,
    paddingRight: 8,
    borderRadius: Radii.lg,
    backgroundColor: Colors.brandDeepSoft,
    ...Shadows.soft,
  },
  text: {
    flexShrink: 1,
    paddingVertical: 10,
    paddingRight: 8,
    fontSize: FontSizes.bodySm,
    fontWeight: '700',
    color: Colors.surfaceBright,
  },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  actionText: { fontSize: FontSizes.bodySm, fontWeight: '800', color: Colors.brandGlow },
});
