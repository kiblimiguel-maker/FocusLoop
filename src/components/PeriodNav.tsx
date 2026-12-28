import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { PressableScale } from './motion';
import { Colors, Shadows } from '../theme/colors';

/** Pfeile links und rechts von einem Zeitraum. */
export default function PeriodNav({
  prevLabel,
  nextLabel,
  onPrev,
  onNext,
  canNext,
  style,
  children,
}: {
  prevLabel: string;
  nextLabel: string;
  onPrev: () => void;
  onNext: () => void;
  canNext: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.row, style]}>
      <PressableScale style={styles.arrow} onPress={onPrev} accessibilityRole="button" accessibilityLabel={prevLabel}>
        <MaterialCommunityIcons name="chevron-left" size={23} color={Colors.primary} />
      </PressableScale>
      <View style={styles.center}>{children}</View>
      <PressableScale
        style={[styles.arrow, !canNext && styles.arrowDisabled]}
        onPress={onNext}
        disabled={!canNext}
        accessibilityRole="button"
        accessibilityLabel={nextLabel}
      >
        <MaterialCommunityIcons
          name="chevron-right"
          size={23}
          color={canNext ? Colors.primary : Colors.outlineVariant}
        />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10 },
  center: { flex: 1, minWidth: 0 },
  arrow: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.soft,
  },
  arrowDisabled: { opacity: 0.52 },
});
