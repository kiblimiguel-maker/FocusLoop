import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  SlideInDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Bump, PressableScale } from './motion';
import { tick } from '../lib/haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { useIsDesktop } from '../theme/layout';
import { GoalInput, GoalWithEntry } from '../store/useGoalStore';
import { GOAL_CATEGORY_MAX_LENGTH, GOAL_TARGET_MAX, GOAL_TITLE_MAX_LENGTH } from '../utils/goalValidation';

const ICON_OPTIONS = [
  'target',
  'dumbbell',
  'book-open-page-variant',
  'bed',
  'brain',
  'leaf',
  'cup-water',
  'run',
  'meditation',
  'food-apple',
  'pencil',
  'broom',
];
const COLOR_OPTIONS = ['#38855a', '#1a6b43', '#4d8f8b', '#487c9d', '#8c6f45', '#94464b'];
const CATEGORY_OPTIONS = ['Fitness', 'Gesundheit', 'Lernen', 'Lesen', 'Mindset'];

interface GoalEditorModalProps {
  visible: boolean;
  goal?: GoalWithEntry | null;
  onClose: () => void;
  onSave: (input: GoalInput) => Promise<void>;
  onDelete?: () => void;
}

export default function GoalEditorModal({ visible, goal, onClose, onSave, onDelete }: GoalEditorModalProps) {
  const isDesktop = useIsDesktop();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [icon, setIcon] = useState(ICON_OPTIONS[0]);
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [targetCount, setTargetCount] = useState(1);
  const [saving, setSaving] = useState(false);

  const y = useSharedValue(0);

  const isEditing = Boolean(goal);
  const canSave = title.trim().length > 0 && !saving;

  const titlePlaceholder = useMemo(() => {
    if (category === 'Fitness') return '3x15 Liegestützen';
    if (category === 'Gesundheit') return '9h Schlaf';
    if (category === 'Lernen') return '30 Minuten Lernen';
    if (category === 'Lesen') return '10 Seiten lesen';
    return 'Tägliches Ziel';
  }, [category]);

  useEffect(() => {
    if (!visible) return;

    setTitle(goal?.title ?? '');
    setCategory(goal?.category ?? '');
    setIcon(goal?.icon ?? ICON_OPTIONS[0]);
    setColor(goal?.color ?? COLOR_OPTIONS[0]);
    setTargetCount(goal?.target_count ?? 1);
    setSaving(false);
    y.value = 0;
  }, [goal, visible, y]);

  /** Erst gleitet das Fenster hinaus, dann schließt es sich. */
  const dismiss = () => {
    if (isDesktop) {
      onClose();
      return;
    }
    y.value = withTiming(760, { duration: 210, easing: Easing.in(Easing.quad) });
    setTimeout(onClose, 170);
  };

  const changeTarget = (step: 1 | -1) => {
    tick();
    setTargetCount((value) => Math.min(GOAL_TARGET_MAX, Math.max(1, value + step)));
  };

  const pull = Gesture.Pan()
    .runOnJS(true)
    .enabled(!isDesktop)
    .activeOffsetY([-6, 6])
    .onUpdate(({ translationY }) => {
      y.value = translationY > 0 ? translationY : translationY * 0.08;
    })
    .onEnd(({ translationY, velocityY }) => {
      if (translationY > 120 || (translationY > 20 && velocityY > 800)) dismiss();
      else y.value = withSpring(0, { damping: 20, stiffness: 260 });
    });
  const sheetPosition = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  const handleSave = async () => {
    if (!canSave) return;

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        category: category.trim(),
        icon,
        color,
        target_count: targetCount,
      });
      dismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <GestureHandlerRootView style={styles.root}>
        <KeyboardAvoidingView
          style={[styles.overlay, isDesktop && styles.overlayDesktop]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={styles.backdrop} onPress={dismiss} />
          <Animated.View style={[styles.position, isDesktop && styles.positionDesktop, sheetPosition]}>
            <Animated.View
              entering={isDesktop ? ZoomIn.duration(200) : SlideInDown.duration(280)}
              style={[
                styles.sheet,
                { paddingBottom: Math.max(22, insets.bottom + 8) },
                isDesktop && styles.sheetDesktop,
              ]}
            >
              <GestureDetector gesture={pull} touchAction={isDesktop ? 'auto' : 'none'}>
                <View>
                  {isDesktop ? null : <View style={styles.sheetHandle} />}
                  <View style={styles.header}>
                    <View style={styles.headerText}>
                      <Text style={styles.title}>{isEditing ? 'Ziel bearbeiten' : 'Neues Ziel'}</Text>
                      <Text style={styles.subtitle}>
                        {isEditing
                          ? 'Feinjustieren und weiterziehen.'
                          : 'Klein genug für heute, klar genug für jeden Tag.'}
                      </Text>
                    </View>
                    <PressableScale
                      style={styles.closeButton}
                      onPress={dismiss}
                      accessibilityRole="button"
                      accessibilityLabel="Schließen"
                    >
                      <MaterialCommunityIcons name="close" size={22} color={Colors.onSurfaceVariant} />
                    </PressableScale>
                  </View>
                </View>
              </GestureDetector>

              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Ziel</Text>
                  <TextInput
                    style={styles.input}
                    placeholder={titlePlaceholder}
                    placeholderTextColor={Colors.outline}
                    value={title}
                    onChangeText={(value) => setTitle(value.slice(0, GOAL_TITLE_MAX_LENGTH))}
                    maxLength={GOAL_TITLE_MAX_LENGTH}
                    returnKeyType="done"
                    onSubmitEditing={handleSave}
                    autoFocus
                  />
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Kategorie</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Optional"
                    placeholderTextColor={Colors.outline}
                    value={category}
                    onChangeText={(value) => setCategory(value.slice(0, GOAL_CATEGORY_MAX_LENGTH))}
                    maxLength={GOAL_CATEGORY_MAX_LENGTH}
                    returnKeyType="done"
                  />
                  <View style={styles.chipRow}>
                    {CATEGORY_OPTIONS.map((option) => {
                      const active = category === option;
                      return (
                        <PressableScale
                          key={option}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => setCategory(active ? '' : option)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>{option}</Text>
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.fieldGroup, styles.countRow]}>
                  <View style={styles.countText}>
                    <Text style={styles.countTitle}>Wie oft am Tag?</Text>
                    <Text style={styles.countHint}>
                      {targetCount === 1 ? 'Einmal abhaken genügt.' : 'Jedes Antippen zählt eins weiter.'}
                    </Text>
                  </View>
                  <View style={styles.stepper}>
                    <PressableScale
                      style={[styles.stepButton, targetCount <= 1 && styles.stepButtonDisabled]}
                      onPress={() => changeTarget(-1)}
                      disabled={targetCount <= 1}
                      accessibilityRole="button"
                      accessibilityLabel="Seltener"
                    >
                      <MaterialCommunityIcons name="minus" size={20} color={Colors.primary} />
                    </PressableScale>
                    <Bump value={targetCount} style={styles.stepValue}>
                      <Text style={styles.stepValueText}>{targetCount}×</Text>
                    </Bump>
                    <PressableScale
                      style={[styles.stepButton, targetCount >= GOAL_TARGET_MAX && styles.stepButtonDisabled]}
                      onPress={() => changeTarget(1)}
                      disabled={targetCount >= GOAL_TARGET_MAX}
                      accessibilityRole="button"
                      accessibilityLabel="Öfter"
                    >
                      <MaterialCommunityIcons name="plus" size={20} color={Colors.primary} />
                    </PressableScale>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Icon</Text>
                  <View style={styles.iconGrid}>
                    {ICON_OPTIONS.map((option) => {
                      const active = icon === option;
                      return (
                        <PressableScale
                          key={option}
                          style={[styles.iconChoice, active && { borderColor: color, backgroundColor: `${color}18` }]}
                          onPress={() => setIcon(option)}
                        >
                          <MaterialCommunityIcons
                            name={option as any}
                            size={22}
                            color={active ? color : Colors.onSurfaceVariant}
                          />
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Farbe</Text>
                  <View style={styles.swatchRow}>
                    {COLOR_OPTIONS.map((option) => {
                      const active = color === option;
                      return (
                        <PressableScale
                          key={option}
                          style={[styles.swatchOuter, active && styles.swatchOuterActive]}
                          onPress={() => setColor(option)}
                        >
                          <View style={[styles.swatch, { backgroundColor: option }]} />
                        </PressableScale>
                      );
                    })}
                  </View>
                </View>
              </ScrollView>

              <PressableScale
                style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={!canSave}
              >
                <MaterialCommunityIcons name="check" size={20} color={Colors.onPrimary} />
                <Text style={styles.saveButtonText}>{saving ? 'Speichert...' : 'Speichern'}</Text>
              </PressableScale>
              {isEditing && onDelete ? (
                <PressableScale
                  style={styles.deleteButton}
                  onPress={() => {
                    onDelete();
                    dismiss();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.deleteButtonText}>Ziel löschen</Text>
                </PressableScale>
              ) : null}
            </Animated.View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(24, 29, 25, 0.28)',
  },
  root: {
    flex: 1,
  },
  position: {
    maxHeight: '90%',
  },
  positionDesktop: {
    width: 520,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  countText: {
    flex: 1,
    minWidth: 0,
  },
  countTitle: {
    fontSize: FontSizes.bodySm,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  countHint: {
    marginTop: 3,
    fontSize: FontSizes.labelSm,
    lineHeight: 17,
    color: Colors.onSurfaceVariant,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerLowest,
  },
  stepButtonDisabled: {
    opacity: 0.4,
  },
  stepValue: {
    minWidth: 46,
    alignItems: 'center',
  },
  stepValueText: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '800',
    color: Colors.onSurface,
    fontVariant: ['tabular-nums'],
  },
  sheet: {
    flexShrink: 1,
    backgroundColor: Colors.surfaceContainerLowest,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.marginMain,
    paddingTop: 10,
    ...Shadows.large,
  },
  overlayDesktop: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetDesktop: {
    borderRadius: 28,
    paddingTop: 24,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.outlineVariant,
    alignSelf: 'center',
    marginBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginBottom: 18,
  },
  title: {
    fontSize: FontSizes.h3,
    fontWeight: '700',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  subtitle: {
    marginTop: 6,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    lineHeight: 20,
    letterSpacing: 0,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
    marginBottom: 8,
  },
  input: {
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    paddingHorizontal: 16,
    fontSize: FontSizes.bodyMd,
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.surfaceContainerLow,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
  chipActive: {
    backgroundColor: Colors.secondaryContainer,
    borderColor: Colors.primaryFixedDim,
  },
  chipText: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  chipTextActive: {
    color: Colors.primary,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  iconChoice: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    backgroundColor: Colors.surfaceContainerLow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  swatchOuter: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOuterActive: {
    borderColor: Colors.onSurface,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
  saveButton: {
    height: 54,
    borderRadius: Radii.md,
    backgroundColor: Colors.primaryContainer,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 10px 18px rgba(56, 133, 90, 0.2)' } as any)
      : {
          shadowColor: Colors.primaryContainer,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.2,
          shadowRadius: 18,
          elevation: 4,
        }),
  },
  saveButtonDisabled: {
    opacity: 0.45,
  },
  deleteButton: {
    minHeight: 44,
    marginTop: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonText: {
    fontSize: FontSizes.bodySm,
    fontWeight: '700',
    color: Colors.error,
  },
  saveButtonText: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '700',
    color: Colors.onPrimary,
    letterSpacing: 0,
  },
});
