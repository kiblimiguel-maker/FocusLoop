import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BrandMark from '../components/BrandMark';
import GoalCard from '../components/GoalCard';
import GoalEditorModal from '../components/GoalEditorModal';
import ProgressRing from '../components/ProgressRing';
import { Bump, Burst, CountUp, GrowBar, PressableScale, SlidingHighlight, useLayouts } from '../components/motion';
import {
  useGoalStore,
  type Achievement,
  type DayProgress,
  type GoalInput,
  type GoalWithEntry,
  type ProductivityInsight,
} from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { DESKTOP_CONTENT_WIDTH, useIsDesktop } from '../theme/layout';
import { addDays, formatLongDate, parseDateKey, toDateKey } from '../utils/dates';
import { calculateGoalProgress } from '../utils/progress';

export default function OverviewScreen() {
  const insets = useSafeAreaInsets();
  const isDesktop = useIsDesktop();
  const {
    goals,
    currentDate,
    loadGoals,
    setCurrentDate,
    addGoal,
    updateGoal,
    deleteGoal,
    toggleGoalCompletion,
    getCurrentStreak,
    getRecentDays,
    getAchievements,
    getInsight,
  } = useGoalStore();

  const [celebration, setCelebration] = useState(0);
  const [chipLayouts, measureChip] = useLayouts();
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalWithEntry | null>(null);
  const [streak, setStreak] = useState(0);
  const [recentDays, setRecentDays] = useState<Record<string, DayProgress>>({});
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [insight, setInsight] = useState<ProductivityInsight | null>(null);

  useEffect(() => {
    loadGoals(currentDate);
  }, [currentDate, loadGoals]);

  useEffect(() => {
    let active = true;

    getCurrentStreak(currentDate)
      .then((nextStreak) => {
        if (active) setStreak(nextStreak);
      })
      .catch(() => {
        if (active) setStreak(0);
      });

    return () => {
      active = false;
    };
  }, [currentDate, getCurrentStreak, goals]);

  useEffect(() => {
    let active = true;

    Promise.all([getAchievements(), getInsight()])
      .then(([nextAchievements, nextInsight]) => {
        if (!active) return;
        setAchievements(nextAchievements);
        setInsight(nextInsight);
      })
      .catch(() => {
        if (!active) return;
        setAchievements([]);
        setInsight(null);
      });

    return () => {
      active = false;
    };
  }, [currentDate, getAchievements, getInsight, goals]);

  const completedGoals = goals.filter((goal) => goal.completed).length;
  const totalGoals = goals.length;
  const progress = calculateGoalProgress(completedGoals, totalGoals);
  const roundedProgress = Math.round(progress);
  const todayKey = toDateKey();
  const yesterdayKey = addDays(todayKey, -1);
  const isToday = currentDate === todayKey;
  const selectedDayLabel = isToday ? 'Heute' : currentDate === yesterdayKey ? 'Gestern' : 'Nachtrag';
  const canMoveForward = currentDate < todayKey;
  const dateChips = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = addDays(todayKey, index - 6);
        const value = parseDateKey(date);
        return {
          date,
          day: value.getDate(),
          weekday: new Intl.DateTimeFormat('de-DE', { weekday: 'short' }).format(value).replace('.', ''),
        };
      }),
    [todayKey]
  );

  useEffect(() => {
    let active = true;

    getRecentDays(dateChips.map((chip) => chip.date))
      .then((days) => {
        if (active) setRecentDays(Object.fromEntries(days.map((day) => [day.date, day])));
      })
      .catch(() => {
        if (active) setRecentDays({});
      });

    return () => {
      active = false;
    };
  }, [dateChips, getRecentDays, goals]);

  const openGoals = totalGoals - completedGoals;
  const ringLabel = totalGoals === 0 ? 'Keine Ziele' : openGoals === 0 ? 'Geschafft' : `Noch ${openGoals} offen`;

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

  const moveDate = async (amount: number) => {
    const nextDate = addDays(currentDate, amount);
    if (nextDate > todayKey) return;
    await setCurrentDate(nextDate);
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
    if (nextCompleted && goals.every((item) => item.completed || item.id === goal.id)) {
      setCelebration((run) => run + 1);
    }
    await toggleGoalCompletion(goal.id, nextCompleted);
  };

  const handleDelete = (goal: GoalWithEntry) => {
    const remove = async () => {
      await deleteGoal(goal.id);
      setEditorOpen(false);
    };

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
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: insets.top + 88 },
          isDesktop && styles.contentDesktop,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={isDesktop && styles.columnMain}>
          <View style={styles.headerSection}>
            <Text style={styles.greeting}>{greeting}</Text>
            <Text style={styles.subtitle}>
              {isToday ? 'Finde deinen Fokus für heute.' : 'Trage deinen Tag in Ruhe nach.'}
            </Text>

            <View style={styles.dateControl}>
              <PressableScale
                style={styles.dateArrow}
                onPress={() => moveDate(-1)}
                accessibilityRole="button"
                accessibilityLabel="Vorheriger Tag"
              >
                <MaterialCommunityIcons name="chevron-left" size={23} color={Colors.primary} />
              </PressableScale>
              <View style={styles.selectedDatePill}>
                <Text style={styles.selectedDateLabel}>{selectedDayLabel}</Text>
                <Text style={styles.selectedDateValue} numberOfLines={1}>{formatLongDate(currentDate)}</Text>
              </View>
              <PressableScale
                style={[styles.dateArrow, !canMoveForward && styles.dateArrowDisabled]}
                onPress={() => moveDate(1)}
                disabled={!canMoveForward}
                accessibilityRole="button"
                accessibilityLabel="Nächster Tag"
              >
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={23}
                  color={canMoveForward ? Colors.primary : Colors.outlineVariant}
                />
              </PressableScale>
            </View>

            <View style={styles.dateChipRow}>
              {dateChips.map((chip) => (
                <View key={chip.date} style={styles.dateChipSlot} onLayout={measureChip(chip.date)} />
              ))}
              <SlidingHighlight target={chipLayouts[currentDate]} style={styles.dateChipActive} />
              <View style={styles.dateChipOverlay}>
              {dateChips.map((chip) => {
                const active = chip.date === currentDate;
                const day = recentDays[chip.date];
                return (
                  <PressableScale
                    key={chip.date}
                    style={styles.dateChip}
                    onPress={() => setCurrentDate(chip.date)}
                    accessibilityRole="button"
                    accessibilityLabel={`Tag ${chip.date}${day?.total ? `, ${day.completed} von ${day.total} Zielen erledigt` : ''}`}
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[styles.dateChipWeekday, active && styles.dateChipTextActive]}>
                      {chip.date === todayKey ? 'Heute' : chip.weekday}
                    </Text>
                    <Text style={[styles.dateChipDay, active && styles.dateChipTextActive]}>
                      {chip.day}
                    </Text>
                    <View style={[styles.dateChipTrack, active && styles.dateChipTrackActive]}>
                      <GrowBar
                        percent={day?.percentage ?? 0}
                        style={[styles.dateChipFill, active && styles.dateChipFillActive]}
                      />
                    </View>
                  </PressableScale>
                );
              })}
              </View>
            </View>
          </View>

          <View style={styles.ringSection}>
            <View style={styles.ringShell}>
              <Burst run={celebration} radius={93} />
              <ProgressRing progress={progress} size={186} strokeWidth={17} />
              <View style={styles.ringCenter}>
                <CountUp value={roundedProgress} suffix="%" style={styles.ringPercentage} />
                <Bump value={ringLabel}>
                  <Text style={styles.ringLabel}>{ringLabel}</Text>
                </Bump>
              </View>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <Bump value={completedGoals} style={styles.metricPill}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.metricValue}>{completedGoals}/{totalGoals}</Text>
              <Text style={styles.metricLabel}>Ziele</Text>
            </Bump>
            <Bump value={streak} style={styles.metricPill}>
              <MaterialCommunityIcons name="fire" size={18} color={Colors.warning} />
              <Text style={styles.metricValue}>{streak}</Text>
              <Text style={styles.metricLabel}>Streak</Text>
            </Bump>
          </View>
        </View>
        <View style={isDesktop && styles.columnSide}>
          <View style={styles.goalsSection}>
            <View style={styles.goalsSectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Tagesziele</Text>
                <Text style={styles.sectionSubtitle}>Tippen zum Abhaken</Text>
              </View>
              <PressableScale
                style={styles.addButton}
                onPress={openCreate}
                accessibilityRole="button"
                accessibilityLabel="Neues Ziel erstellen"
              >
                <MaterialCommunityIcons name="plus" size={22} color={Colors.onPrimary} />
              </PressableScale>
            </View>

            {goals.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyMark}>
                  <BrandMark size={64} />
                </View>
                <Text style={styles.emptyText}>
                  {isToday ? 'Noch keine Ziele für heute.' : 'Keine aktiven Ziele an diesem Tag.'}
                </Text>
                <PressableScale style={styles.emptyButton} onPress={openCreate}>
                  <Text style={styles.emptyButtonText}>Erstes Ziel erstellen</Text>
                </PressableScale>
              </View>
            ) : (
              goals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onToggle={() => handleToggle(goal)}
                  onEdit={() => openEdit(goal)}
                />
              ))
            )}
          </View>

          {insight ? (
            <View style={[styles.insightCard, styles[`insight_${insight.tone}`]]}>
              <View style={styles.insightIcon}>
                <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color={Colors.primary} />
              </View>
              <View style={styles.insightText}>
                <Text style={styles.insightTitle}>{insight.title}</Text>
                <Text style={styles.insightBody}>{insight.body}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.achievementGrid}>
            {achievements.map((achievement) => (
              <View
                key={achievement.id}
                style={[styles.achievementCard, achievement.unlocked && styles.achievementUnlocked]}
              >
                <View style={styles.achievementHeader}>
                  <View style={[styles.achievementIcon, !achievement.unlocked && styles.achievementIconLocked]}>
                    {achievement.id === 'first-loop' ? (
                      <BrandMark
                        size={19}
                        color={achievement.unlocked ? Colors.onPrimary : Colors.primary}
                        dotColor={achievement.unlocked ? Colors.brandGlow : Colors.primary}
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name={achievement.icon as any}
                        size={17}
                        color={achievement.unlocked ? Colors.onPrimary : Colors.primary}
                      />
                    )}
                  </View>
                  <Text style={styles.achievementPercent}>{Math.round(achievement.progress * 100)}%</Text>
                </View>
                <Text style={styles.achievementTitle}>{achievement.title}</Text>
                <Text style={styles.achievementDescription}>{achievement.description}</Text>
                <View style={styles.achievementTrack}>
                  <GrowBar percent={Math.round(achievement.progress * 100)} style={styles.achievementFill} />
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <GoalEditorModal
        visible={editorOpen}
        goal={editingGoal}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveGoal}
        onDelete={editingGoal ? () => handleDelete(editingGoal) : undefined}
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
    paddingBottom: 40,
  },
  contentDesktop: {
    maxWidth: DESKTOP_CONTENT_WIDTH,
    paddingHorizontal: 32,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 48,
  },
  columnMain: {
    flex: 1,
    minWidth: 0,
  },
  columnSide: {
    flex: 1.2,
    minWidth: 0,
  },
  headerSection: {
    alignItems: 'center',
    marginBottom: 16,
  },
  greeting: {
    fontSize: FontSizes.h2,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
    lineHeight: 38,
    marginBottom: Spacing.unit,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FontSizes.bodyMd,
    color: Colors.onSurfaceVariant,
    lineHeight: 22,
    textAlign: 'center',
    letterSpacing: 0,
  },
  dateControl: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  dateArrow: {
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
  dateArrowDisabled: {
    opacity: 0.52,
  },
  selectedDatePill: {
    flex: 1,
    minHeight: 48,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  selectedDateLabel: {
    fontSize: FontSizes.labelSm,
    fontWeight: '900',
    color: Colors.primary,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  selectedDateValue: {
    marginTop: 1,
    fontSize: FontSizes.bodyMd,
    fontWeight: '900',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  dateChipRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  dateChipSlot: {
    flex: 1,
    minHeight: 54,
    borderRadius: Radii.md,
    backgroundColor: 'rgba(255, 250, 243, 0.46)',
    borderWidth: 1,
    borderColor: 'rgba(88, 97, 84, 0.08)',
  },
  dateChipOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    gap: 6,
  },
  dateChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateChipActive: {
    borderRadius: Radii.md,
    backgroundColor: Colors.brandDeep,
  },
  dateChipWeekday: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  dateChipDay: {
    marginTop: 3,
    fontSize: FontSizes.bodySm,
    fontWeight: '900',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  dateChipTrack: {
    width: 22,
    height: 4,
    borderRadius: 2,
    marginTop: 5,
    backgroundColor: 'rgba(88, 97, 84, 0.16)',
    overflow: 'hidden',
  },
  dateChipTrackActive: {
    backgroundColor: 'rgba(207, 234, 178, 0.22)',
  },
  dateChipFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: Colors.brandGreen,
  },
  dateChipFillActive: {
    backgroundColor: Colors.brandGlow,
  },
  dateChipTextActive: {
    color: Colors.brandMint,
  },
  ringSection: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  ringShell: {
    width: 196,
    height: 196,
    borderRadius: 98,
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
    fontSize: 42,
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
    marginBottom: 24,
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
  insightCard: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: Radii.lg,
    padding: 16,
    marginBottom: Spacing.gutterCard,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  insight_calm: {
    backgroundColor: Colors.surfaceContainerLowest,
  },
  insight_success: {
    backgroundColor: '#eef8e8',
  },
  insight_focus: {
    backgroundColor: Colors.tertiarySoft,
  },
  insightIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightText: {
    flex: 1,
    minWidth: 0,
  },
  insightTitle: {
    fontSize: FontSizes.bodyMd,
    fontWeight: '900',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  insightBody: {
    marginTop: 5,
    fontSize: FontSizes.bodySm,
    lineHeight: 21,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  achievementGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  achievementCard: {
    flexGrow: 1,
    flexBasis: '47%',
    minHeight: 138,
    borderRadius: Radii.lg,
    padding: 14,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  achievementUnlocked: {
    borderColor: 'rgba(26, 107, 67, 0.28)',
    backgroundColor: '#f6fbf2',
  },
  achievementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  achievementIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementIconLocked: {
    backgroundColor: Colors.primarySoft,
  },
  achievementPercent: {
    fontSize: FontSizes.labelSm,
    fontWeight: '900',
    color: Colors.primary,
    letterSpacing: 0,
  },
  achievementTitle: {
    fontSize: FontSizes.bodySm,
    fontWeight: '900',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  achievementDescription: {
    marginTop: 4,
    minHeight: 36,
    fontSize: FontSizes.labelSm,
    lineHeight: 17,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  achievementTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.surfaceContainerHigh,
    overflow: 'hidden',
    marginTop: 12,
  },
  achievementFill: {
    height: '100%',
    minWidth: 3,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  goalsSection: {
    gap: 12,
    marginBottom: Spacing.stackLg,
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
  emptyMark: {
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
