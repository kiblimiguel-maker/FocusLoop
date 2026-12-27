import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ProgressRing from '../components/ProgressRing';
import { CountUp, GrowBar, PressableScale, useVisible } from '../components/motion';
import { DayProgress, WeekSummary, useGoalStore } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { DESKTOP_CONTENT_WIDTH, useIsDesktop } from '../theme/layout';

function StatTile({
  icon,
  label,
  value,
}: {
  icon: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.statTile}>
      <View style={styles.statIcon}>
        <MaterialCommunityIcons name={icon as any} size={18} color={Colors.primary} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function DayBar({ day, visible, delay, onPress }: {
  day: DayProgress;
  visible: boolean;
  delay: number;
  onPress: () => void;
}) {
  const barColor = day.isPerfect
    ? Colors.primary
    : day.percentage >= 67
      ? Colors.primaryContainer
      : day.percentage >= 34
        ? Colors.primaryFixedDim
        : Colors.outlineVariant;

  return (
    <PressableScale
      style={styles.dayBarRow}
      scaleTo={0.97}
      onPress={onPress}
      disabled={day.isFuture}
      accessibilityRole="button"
      accessibilityLabel={`${day.label} öffnen, ${day.completed} von ${day.total} Zielen erledigt`}
    >
      <View style={styles.dayLabelWrap}>
        <Text style={[styles.dayLabel, day.isPerfect && styles.dayLabelStrong]}>{day.label}</Text>
      </View>
      <View style={styles.barTrack}>
        <GrowBar
          percent={visible ? day.percentage : 0}
          delay={delay}
          style={[styles.barFill, { backgroundColor: day.isFuture ? Colors.surfaceContainerHigh : barColor }]}
        />
      </View>
      <Text style={[styles.dayPercent, day.isPerfect && styles.dayPercentStrong]}>
        {day.isFuture ? '-' : `${day.percentage}%`}
      </Text>
    </PressableScale>
  );
}

export default function WeekScreen() {
  const isDesktop = useIsDesktop();
  const currentDate = useGoalStore((state) => state.currentDate);
  const goals = useGoalStore((state) => state.goals);
  const getWeekSummary = useGoalStore((state) => state.getWeekSummary);
  const visible = useVisible();
  const navigation = useNavigation<any>();
  const setCurrentDate = useGoalStore((state) => state.setCurrentDate);
  const openDay = (date: string) => {
    setCurrentDate(date);
    navigation.navigate('Overview');
  };
  const [summary, setSummary] = useState<WeekSummary | null>(null);

  useEffect(() => {
    let active = true;

    getWeekSummary(currentDate)
      .then((nextSummary) => {
        if (active) setSummary(nextSummary);
      })
      .catch(() => {
        if (active) setSummary(null);
      });

    return () => {
      active = false;
    };
  }, [currentDate, getWeekSummary, goals]);

  const average = visible ? summary?.average ?? 0 : 0;
  const bestDay = summary?.bestDay?.label ?? '-';
  const perfectDays = summary?.days.filter((day) => day.isPerfect).length ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.contentContainer, isDesktop && styles.contentDesktop]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.heroSection, isDesktop && styles.columnMain]}>
        <Text style={styles.sectionTitle}>Wochendurchschnitt</Text>
        <View style={styles.ringWrapper}>
          <ProgressRing progress={average} size={226} strokeWidth={13} />
          <View style={styles.ringCenter}>
            <CountUp value={average} suffix="%" style={styles.ringPercentage} />
            <Text style={styles.ringLabel}>Diese Woche</Text>
          </View>
        </View>
      </View>

      <View style={isDesktop && styles.columnSide}>
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <View>
              <Text style={styles.chartTitle}>Tagesleistung</Text>
              <Text style={styles.chartSubtitle}>Tippe auf einen Tag</Text>
            </View>
            <View style={styles.weekBadge}>
              <MaterialCommunityIcons name="calendar-week" size={16} color={Colors.primary} />
              <Text style={styles.weekBadgeText}>Woche</Text>
            </View>
          </View>

          <View style={styles.dayBars}>
            {(summary?.days ?? []).map((day, index) => (
              <DayBar key={day.date} day={day} visible={visible} delay={index * 55} onPress={() => openDay(day.date)} />
            ))}
          </View>
        </View>

        <View style={styles.statsGrid}>
          <StatTile icon="trophy-outline" label="Bester Tag" value={bestDay} />
          <StatTile icon="check-decagram-outline" label="Perfekte Tage" value={`${perfectDays}`} />
          <StatTile
            icon="checkbox-marked-circle-outline"
            label="Erreicht"
            value={`${summary?.completed ?? 0}/${summary?.total ?? 0}`}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  heroSection: {
    alignItems: 'center',
    paddingTop: 18,
    marginBottom: 34,
  },
  sectionTitle: {
    fontSize: FontSizes.h3,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
    marginBottom: Spacing.stackMd,
  },
  ringWrapper: {
    width: 246,
    height: 246,
    borderRadius: 123,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 250, 243, 0.32)',
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  ringPercentage: {
    fontSize: FontSizes.h1,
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
  chartCard: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    marginBottom: Spacing.gutterCard,
    ...Shadows.soft,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    marginBottom: 22,
  },
  chartTitle: {
    fontSize: FontSizes.bodyLg,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  chartSubtitle: {
    marginTop: 4,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  weekBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.primarySoft,
  },
  weekBadgeText: {
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  dayBars: {
    gap: 12,
  },
  dayBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 28,
  },
  dayLabelWrap: {
    width: 28,
  },
  dayLabel: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  dayLabelStrong: {
    color: Colors.primary,
  },
  barTrack: {
    flex: 1,
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.surfaceContainerHigh,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    minWidth: 4,
    borderRadius: 6,
  },
  dayPercent: {
    width: 42,
    textAlign: 'right',
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  dayPercentStrong: {
    color: Colors.primary,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  statTile: {
    flex: 1,
    minHeight: 126,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceContainerLowest,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    justifyContent: 'space-between',
    ...Shadows.soft,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
  },
  statLabel: {
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  statValue: {
    fontSize: FontSizes.h3,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
});
