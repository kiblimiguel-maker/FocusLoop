import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import GoalEditorModal from '../components/GoalEditorModal';
import ProgressRing from '../components/ProgressRing';
import { GoalInput, GoalWithEntry, useGoalStore } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { formatLongDate } from '../utils/dates';

export default function OverviewScreen() {
  const {
    goals,
    currentDate,
    loadGoals,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleGoalCompletion,
    getCurrentStreak,
  } = useGoalStore();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalWithEntry | null>(null);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    loadGoals(currentDate);
  }, [currentDate, loadGoals]);

  useEffect(() => {
    getCurrentStreak(currentDate).then(setStreak);
  }, [currentDate, getCurrentStreak, goals]);

  const completedGoals = goals.filter((goal) => goal.completed).length;
  const totalGoals = goals.length;
  const progress = totalGoals > 0 ? (completedGoals / totalGoals) * 100 : 0;
  const roundedProgress = Math.round(progress);

  const greeting = useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Guten Morgen';
    if (hour < 18) return 'Guten Tag';
    return 'Guten Abend';
  }, []);

  const openCreate = () => {
    setEditingGoal(null);
    setEditorOpen(true);
  };

  const openEdit = (goal: GoalWithEntry) => {
    setEditingGoal(goal);
    setEditorOpen(true);
  };

  const handleSaveGoal = async (input: GoalInput) => {
    if (editingGoal) {
      await updateGoal(editingGoal.id, input);
    } else {
      await addGoal(input);
    }
  };

  const handleToggle = async (goal: GoalWithEntry) => {
    const nextCompleted = !goal.completed;
    if (Platform.OS !== 'web' && nextCompleted) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    await toggleGoalCompletion(goal.id, nextCompleted);
  };

  const handleDelete = (goal: GoalWithEntry) => {
    const remove = () => deleteGoal(goal.id);

    if (Platform.OS === 'web') {
      if (window.confirm(`"${goal.title}" wirklich löschen?`)) remove();
      return;
    }

    Alert.alert('Ziel löschen', `"${goal.title}" wirklich löschen?`, [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Löschen', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerSection}>
          <Text style={styles.greeting}>{greeting}</Text>
          <Text style={styles.subtitle}>Finde deinen Fokus für heute.</Text>
          <Text style={styles.dateText}>{formatLongDate(currentDate)}</Text>
        </View>

        <View style={styles.ringSection}>
          <View style={styles.ringShell}>
            <ProgressRing progress={progress} size={252} strokeWidth={16} />
            <View style={styles.ringCenter}>
              <Text style={styles.ringPercentage}>{roundedProgress}%</Text>
              <Text style={styles.ringLabel}>Heute</Text>
            </View>
          </View>
        </View>

        <View style={styles.metricsRow}>
          <View style={styles.metricPill}>
            <MaterialCommunityIcons name="check-circle-outline" size={18} color={Colors.primary} />
            <Text style={styles.metricValue}>{completedGoals}/{totalGoals}</Text>
            <Text style={styles.metricLabel}>Ziele</Text>
          </View>
          <View style={styles.metricPill}>
            <MaterialCommunityIcons name="fire" size={18} color={Colors.warning} />
            <Text style={styles.metricValue}>{streak}</Text>
            <Text style={styles.metricLabel}>Streak</Text>
          </View>
        </View>

        <View style={styles.goalsSection}>
          <View style={styles.goalsSectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Tagesziele</Text>
              <Text style={styles.sectionSubtitle}>Tippen zum Abhaken</Text>
            </View>
            <TouchableOpacity style={styles.addButton} onPress={openCreate} activeOpacity={0.78}>
              <MaterialCommunityIcons name="plus" size={22} color={Colors.onPrimary} />
            </TouchableOpacity>
          </View>

          {goals.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <MaterialCommunityIcons name="target" size={34} color={Colors.primary} />
              </View>
              <Text style={styles.emptyText}>Noch keine Ziele für heute.</Text>
              <TouchableOpacity style={styles.emptyButton} onPress={openCreate} activeOpacity={0.78}>
                <Text style={styles.emptyButtonText}>Erstes Ziel erstellen</Text>
              </TouchableOpacity>
            </View>
          ) : (
            goals.map((goal) => (
              <View key={goal.id} style={styles.goalCard}>
                <TouchableOpacity
                  style={styles.goalTouchable}
                  onPress={() => handleToggle(goal)}
                  activeOpacity={0.74}
                >
                  <View style={[styles.goalIcon, { backgroundColor: `${goal.color}18` }]}>
                    <MaterialCommunityIcons name={goal.icon as any} size={22} color={goal.color} />
                  </View>

                  <View style={styles.goalInfo}>
                    <Text style={[styles.goalTitle, goal.completed && styles.goalTitleCompleted]}>
                      {goal.title}
                    </Text>
                    <View style={styles.goalMetaRow}>
                      {goal.category ? (
                        <Text style={styles.goalCategory}>{goal.category}</Text>
                      ) : null}
                      <Text style={styles.goalState}>
                        {goal.completed ? 'Erledigt' : 'Offen'}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.checkbox, goal.completed && styles.checkboxCompleted]}>
                    {goal.completed ? (
                      <MaterialCommunityIcons name="check" size={16} color={Colors.onPrimary} />
                    ) : null}
                  </View>
                </TouchableOpacity>

                <View style={styles.goalActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => openEdit(goal)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="pencil-outline" size={18} color={Colors.onSurfaceVariant} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDelete(goal)}
                    activeOpacity={0.7}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={Colors.outline} />
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <GoalEditorModal
        visible={editorOpen}
        goal={editingGoal}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveGoal}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
  contentContainer: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: Spacing.marginMain,
    paddingTop: 108,
    paddingBottom: 128,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  greeting: {
    fontSize: FontSizes.h1,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
    lineHeight: 46,
    marginBottom: Spacing.stackSm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FontSizes.bodyLg,
    color: Colors.onSurfaceVariant,
    lineHeight: 27,
    textAlign: 'center',
    letterSpacing: 0,
  },
  dateText: {
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
    marginTop: Spacing.stackSm,
    textTransform: 'uppercase',
  },
  ringSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  ringShell: {
    width: 272,
    height: 272,
    borderRadius: 136,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 250, 243, 0.34)',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPercentage: {
    fontSize: 48,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  ringLabel: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: Spacing.sectionGap,
  },
  metricPill: {
    minWidth: 128,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.pill,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
  metricValue: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  metricLabel: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  goalsSection: {
    gap: Spacing.stackMd,
  },
  goalsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.stackSm,
  },
  sectionTitle: {
    fontSize: FontSizes.h3,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  sectionSubtitle: {
    marginTop: 3,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 10px 18px rgba(26, 107, 67, 0.22)' } as any)
      : {
          shadowColor: Colors.primary,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.22,
          shadowRadius: 18,
          elevation: 4,
        }),
  },
  goalCard: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  goalTouchable: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  goalIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalInfo: {
    flex: 1,
    minWidth: 0,
  },
  goalTitle: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '700',
    color: Colors.onSurface,
    lineHeight: 23,
    letterSpacing: 0,
  },
  goalTitleCompleted: {
    textDecorationLine: 'line-through',
    color: Colors.onSurfaceVariant,
  },
  goalMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  goalCategory: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0,
  },
  goalState: {
    fontSize: FontSizes.labelSm,
    fontWeight: '700',
    color: Colors.outline,
    letterSpacing: 0,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: Colors.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCompleted: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  goalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 8,
  },
  actionButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerLow,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 34,
    paddingHorizontal: 20,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  emptyIcon: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyText: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '700',
    color: Colors.onSurface,
    marginBottom: 14,
    textAlign: 'center',
    letterSpacing: 0,
  },
  emptyButton: {
    borderRadius: Radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: Colors.primary,
  },
  emptyButtonText: {
    color: Colors.onPrimary,
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    letterSpacing: 0,
  },
});
