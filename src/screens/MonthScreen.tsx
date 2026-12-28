import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import BrandMark from '../components/BrandMark';
import PeriodNav from '../components/PeriodNav';
import ProgressRing from '../components/ProgressRing';
import { CountUp, PopIn, PressableScale, useSwipePages, useVisible } from '../components/motion';
import { DayProgress, MonthSummary, useGoalStore } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { DESKTOP_CONTENT_WIDTH, useIsDesktop } from '../theme/layout';
import { loopPath } from '../utils/loopPath';
import { formatMonthYear, getMonthDay, toDateKey } from '../utils/dates';

/** Perfekte Tage tragen das Logo als Ring um die Zahl. */
const PERFECT_LOOP = loopPath(50, 38, 8, 40, 4);

const WEEKDAY_HEADERS = ['MO', 'DI', 'MI', 'DO', 'FR', 'SA', 'SO'];

function getLevelStyle(level: number) {
  switch (level) {
    case 0:
      return styles.levelNone;
    case 1:
      return styles.levelLow;
    case 2:
      return styles.levelMedium;
    case 3:
      return styles.levelGood;
    case 4:
      return styles.levelPerfect;
    default:
      return styles.levelEmpty;
  }
}

function getLevelTextStyle(level: number) {
  if (level <= 0) return styles.dayTextMuted;
  return styles.dayTextFilled;
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <MaterialCommunityIcons name={icon as any} size={20} color={Colors.primary} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export default function MonthScreen() {
  const isDesktop = useIsDesktop();
  const currentDate = useGoalStore((state) => state.currentDate);
  const goals = useGoalStore((state) => state.goals);
  const getMonthSummary = useGoalStore((state) => state.getMonthSummary);
  const visible = useVisible();
  const navigation = useNavigation<any>();
  const setCurrentDate = useGoalStore((state) => state.setCurrentDate);
  const openDay = (date: string) => {
    setCurrentDate(date);
    navigation.navigate('Overview');
  };
  const [summary, setSummary] = useState<MonthSummary | null>(null);

  // Blättern ändert nur diese Seite, nicht den gewählten Tag der Übersicht
  const [month, setMonth] = useState(() => currentDate.slice(0, 7));
  useEffect(() => setMonth(currentDate.slice(0, 7)), [currentDate]);
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5)) - 1;
  const canNext = month < toDateKey().slice(0, 7);
  const move = (months: number) => setMonth(toDateKey(new Date(year, monthIndex + months, 1)).slice(0, 7));
  const monthName = formatMonthYear(year, monthIndex);

  useEffect(() => {
    let active = true;

    getMonthSummary(year, monthIndex)
      .then((nextSummary) => {
        if (active) setSummary(nextSummary);
      })
      .catch(() => {
        if (active) setSummary(null);
      });

    return () => {
      active = false;
    };
  }, [getMonthSummary, goals, monthIndex, year]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
    const startOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const emptyCells = Array.from({ length: startOffset }, () => null);
    return [...emptyCells, ...(summary?.days ?? [])] as Array<DayProgress | null>;
  }, [monthIndex, summary?.days, year]);

  const pages = useSwipePages({
    page: summary?.days[0]?.date,
    canNext,
    onPrev: () => move(-1),
    onNext: () => canNext && move(1),
  });

  const average = visible ? (summary?.average ?? 0) : 0;
  const bestDayText = summary?.bestDay ? `${getMonthDay(summary.bestDay.date)}.` : '-';

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.contentContainer, isDesktop && styles.contentDesktop]}
      showsVerticalScrollIndicator={false}
    >
      <GestureDetector gesture={pages.createGesture()} touchAction="pan-y">
        <View style={[styles.column, isDesktop && styles.columnMain]}>
          <PeriodNav
            prevLabel="Vorheriger Monat"
            nextLabel="Nächster Monat"
            onPrev={() => move(-1)}
            onNext={() => move(1)}
            canNext={canNext}
          >
            <View style={styles.headerSection}>
              <Text style={styles.title}>{monthName}</Text>
              <Text style={styles.subtitle}>Beständigkeit aufbauen</Text>
            </View>
          </PeriodNav>

          <Animated.View style={[styles.ringSection, pages.style]}>
            <View style={styles.ringBackground}>
              <ProgressRing progress={average} size={230} strokeWidth={14} />
              <View style={styles.ringCenter}>
                <CountUp value={average} suffix="%" style={styles.ringPercentage} />
                <Text style={styles.ringLabel}>Monat</Text>
              </View>
            </View>
          </Animated.View>
        </View>
      </GestureDetector>
      <GestureDetector gesture={pages.createGesture()} touchAction="pan-y">
        <Animated.View style={[styles.column, isDesktop && styles.columnSide, pages.style]}>
          <View style={styles.gridCard}>
            <View style={styles.gridHeader}>
              <View>
                <Text style={styles.gridHeaderLabel}>Performance-Grid</Text>
                <Text style={styles.gridHeaderSubline}>Tippe auf einen Tag</Text>
              </View>
              <Text style={styles.gridHeaderCount}>
                {summary?.completed ?? 0}/{summary?.total ?? 0}
              </Text>
            </View>

            <View style={styles.weekdayRow}>
              {WEEKDAY_HEADERS.map((label) => (
                <View key={label} style={styles.dayCellWrapper}>
                  <Text style={styles.weekdayLabel}>{label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.daysGrid}>
              {calendarCells.map((item, index) => (
                <View key={item?.date ?? `empty-${index}`} style={styles.dayCellWrapper}>
                  {item ? (
                    <PopIn shown={visible} delay={index * 9} style={styles.dayPop}>
                      <PressableScale
                        style={[styles.dayCell, getLevelStyle(item.level)]}
                        scaleTo={0.84}
                        onPress={() => openDay(item.date)}
                        disabled={item.isFuture}
                        accessibilityRole="button"
                        accessibilityLabel={`${getMonthDay(item.date)}. öffnen, ${item.completed} von ${item.total} Zielen erledigt`}
                      >
                        {item.isPerfect ? (
                          <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100">
                            <Path d={PERFECT_LOOP} fill={Colors.brandGlow} />
                          </Svg>
                        ) : null}
                        <Text style={[styles.dayText, getLevelTextStyle(item.level)]}>{getMonthDay(item.date)}</Text>
                      </PressableScale>
                    </PopIn>
                  ) : (
                    <View style={styles.dayCell} />
                  )}
                </View>
              ))}
            </View>

            <View style={styles.legend}>
              <Text style={styles.legendText}>Weniger</Text>
              <View style={styles.legendDots}>
                <View style={[styles.legendDot, styles.levelNone]} />
                <View style={[styles.legendDot, styles.levelLow]} />
                <View style={[styles.legendDot, styles.levelMedium]} />
                <View style={[styles.legendDot, styles.levelPerfect]} />
              </View>
              <Text style={styles.legendText}>Mehr</Text>
              <View style={styles.legendPerfect}>
                <BrandMark size={16} />
                <Text style={styles.legendText}>Alles geschafft</Text>
              </View>
            </View>
          </View>

          <View style={styles.statsRow}>
            <StatCard icon="chart-donut" label="Durchschnitt" value={`${summary?.average ?? 0}%`} />
            <StatCard icon="fire" label="Beste Streak" value={`${summary?.bestStreak ?? 0}`} />
            <StatCard icon="star-outline" label="Bester Tag" value={bestDayText} />
          </View>
        </Animated.View>
      </GestureDetector>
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
    gap: Spacing.gutterCard,
  },
  contentDesktop: {
    maxWidth: DESKTOP_CONTENT_WIDTH,
    paddingHorizontal: 32,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 48,
  },
  column: {
    gap: Spacing.gutterCard,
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
    gap: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  subtitle: {
    fontSize: FontSizes.bodyMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  ringSection: {
    alignItems: 'center',
    marginVertical: 14,
  },
  ringBackground: {
    width: 252,
    height: 252,
    borderRadius: 126,
    backgroundColor: 'rgba(255, 250, 243, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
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
  gridCard: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.xl,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.stackMd,
    gap: 12,
  },
  gridHeaderLabel: {
    fontSize: FontSizes.bodyLg,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  gridHeaderSubline: {
    marginTop: 3,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  gridHeaderCount: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  weekdayLabel: {
    fontSize: FontSizes.navLabel,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    opacity: 0.65,
    letterSpacing: 0,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellWrapper: {
    width: '14.285%',
    aspectRatio: 1,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayPop: {
    width: '100%',
    alignItems: 'center',
  },
  dayCell: {
    width: '100%',
    maxWidth: 38,
    aspectRatio: 1,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: FontSizes.labelSm,
    fontWeight: '800',
    letterSpacing: 0,
  },
  dayTextFilled: {
    color: Colors.onPrimary,
  },
  dayTextMuted: {
    color: Colors.onSurfaceVariant,
    opacity: 0.72,
  },
  levelEmpty: {},
  levelNone: {
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
  },
  levelLow: {
    backgroundColor: 'rgba(137, 215, 165, 0.32)',
  },
  levelMedium: {
    backgroundColor: 'rgba(56, 133, 90, 0.56)',
  },
  levelGood: {
    backgroundColor: 'rgba(26, 107, 67, 0.78)',
  },
  levelPerfect: {
    backgroundColor: Colors.primary,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  legendText: {
    fontSize: FontSizes.navLabel,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    opacity: 0.65,
    letterSpacing: 0,
  },
  legendDots: {
    flexDirection: 'row',
    gap: 4,
  },
  legendPerfect: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 10,
  },
  legendDot: {
    width: 16,
    height: 16,
    borderRadius: 6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minHeight: 116,
    backgroundColor: Colors.surfaceContainerLowest,
    borderRadius: Radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    justifyContent: 'space-between',
    ...Shadows.soft,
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
