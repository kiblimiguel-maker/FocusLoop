import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import AppIcon from './AppIcon';
import { PressableScale } from './motion';
import { useInstall } from '../lib/install';
import { Colors, FontSizes, Radii, Shadows } from '../theme/colors';

/** Bietet an, FocusLoop mit Icon ins Dock oder auf den Home-Bildschirm zu legen. */
export default function InstallCard({ compact = false }: { compact?: boolean }) {
  const { state, install } = useInstall();
  const [open, setOpen] = useState(false);
  if (state.kind === 'none') return null;

  const steps = state.kind === 'steps' ? state.steps : null;
  const showSteps = steps !== null && (open || !compact);

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={[styles.row, compact && styles.rowCompact]}>
        <AppIcon size={compact ? 48 : 64} />
        <View style={styles.text}>
          <Text style={[styles.title, compact && styles.titleCompact]}>FocusLoop als App</Text>
          <Text style={styles.body}>Eigenes Icon und Fenster, ohne Browserleiste.</Text>
        </View>
      </View>
      {showSteps ? (
        <Animated.View entering={FadeInDown.duration(200)} style={styles.steps}>
          {steps.map((step, index) => (
            <View key={step} style={styles.step}>
              <Text style={styles.stepNumber}>{index + 1}</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </Animated.View>
      ) : null}
      {steps === null || (compact && !open) ? (
        <PressableScale
          style={styles.button}
          onPress={() => (steps ? setOpen(true) : install())}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{steps ? 'So geht’s' : 'Installieren'}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    gap: 14,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  cardCompact: { padding: 14, gap: 12, borderRadius: Radii.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  rowCompact: { flexDirection: 'column', alignItems: 'flex-start', gap: 10 },
  text: { flexShrink: 1 },
  title: { fontSize: FontSizes.bodyLg, fontWeight: '800', color: Colors.onSurface },
  titleCompact: { fontSize: FontSizes.bodySm },
  body: { marginTop: 3, fontSize: FontSizes.labelMd, lineHeight: 19, color: Colors.onSurfaceVariant },
  steps: { gap: 8 },
  step: { flexDirection: 'row', gap: 10 },
  stepNumber: { width: 14, fontSize: FontSizes.labelMd, lineHeight: 19, fontWeight: '800', color: Colors.primary },
  stepText: { flex: 1, fontSize: FontSizes.labelMd, lineHeight: 19, color: Colors.onSurface },
  button: {
    minHeight: 42,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
  },
  buttonText: { fontSize: FontSizes.labelMd, fontWeight: '800', color: Colors.onPrimary },
});
