import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';
import PeriodNav from '../components/PeriodNav';
import ProgressRing from '../components/ProgressRing';
import { CountUp, GrowBar, PopIn, useSwipePages, useVisible } from '../components/motion';
import { DayProgress, YearSummary, useGoalStore } from '../store/useGoalStore';
import { Colors, FontSizes, Radii, Shadows, Spacing } from '../theme/colors';
import { DESKTOP_CONTENT_WIDTH, useIsDesktop } from '../theme/layout';
import { formatLongDate, parseDateKey } from '../utils/dates';

function getDotStyle(level: number) {
  switch (level) {
    case 0:
      return styles.dotNone;
    case 1:
      return styles.dotLow;
    case 2:
      return styles.dotMid;
    case 3:
      return styles.dotGood;
    case 4:
      return styles.dotPerfect;
    default:
      return styles.dotFuture;
  }
}

function chunkWeeks(days: DayProgress[]) {
  if (days.length === 0) return [];

  const firstDay = parseDateKey(days[0].date).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const cells: Array<DayProgress | null> = [...Array.from({ length: offset }, () => null), ...days];

  const weeks: Array<Array<DayProgress | null>> = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

function StatCard({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statIcon}>
        <MaterialCommunityIcons name={icon as any} size={18} color={Colors.primary} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export default function YearScreen() {
  const isDesktop = useIsDesktop();
  const currentDate = useGoalStore((state) => state.currentDate);
  const goals = useGoalStore((state) => state.goals);
  const getYearSummary = useGoalStore((state) => state.getYearSummary);
  // Blättern ändert nur diese Seite, nicht den gewählten Tag der Übersicht
  const selectedYear = parseDateKey(currentDate).getFullYear();
  const [year, setYear] = useState(selectedYear);
  useEffect(() => setYear(selectedYear), [selectedYear]);
  const canNext = year < new Date().getFullYear();
  const move = (years: number) => {
    setPicked(null);
    setYear((value) => value + years);
  };
  const visible = useVisible();
  const [picked, setPicked] = useState<DayProgress | null>(null);
  const [summary, setSummary] = useState<YearSummary | null>(null);

  useEffect(() => {
    let active = true;

    getYearSummary(year)
      .then((nextSummary) => {
        if (active) setSummary(nextSummary);
      })
      .catch(() => {
        if (active) setSummary(null);
      });

    return () => {
      active = false;
    };
  }, [getYearSummary, goals, year]);

  const pages = useSwipePages({
    page: summary ? String(summary.year) : undefined,
    canNext,
    onPrev: () => move(-1),
    onNext: () => canNext && move(1),
  });

  const average = visible ? (summary?.average ?? 0) : 0;
  const pickedText = picked
    ? `${formatLongDate(picked.date)}: ${picked.total ? `${picked.completed} von ${picked.total} Zielen` : 'keine Ziele'}`
    : 'Tippe auf einen Punkt für den Tag';
  const weeks = useMemo(() => chunkWeeks(summary?.days ?? []), [summary?.days]);

  // Auf dem Handy passt nicht das ganze Jahr ins Bild: mit der aktuellen Woche am rechten Rand beginnen
  const heatmapRef = useRef<ScrollView>(null);
  const [heatmapWidth, setHeatmapWidth] = useState(0);
  const currentWeek = weeks.reduce((last, week, index) => (week.some((day) => day && !day.isFuture) ? index : last), 0);
  useEffect(() => {
    if (isDesktop || !heatmapWidth) return;
    heatmapRef.current?.scrollTo({ x: Math.max(0, (currentWeek + 1) * WEEK_WIDTH - heatmapWidth), animated: false });
  }, [currentWeek, heatmapWidth, isDesktop, visible]);

  const monthBars = useMemo(() => {
    const formatter = new Intl.DateTimeFormat('de-DE', { month: 'short' });
    return Array.from({ length: 12 }, (_, monthIndex) => {
      const monthDays = summary?.days.filter((day) => parseDateKey(day.date).getMonth() === monthIndex) ?? [];
      const daysWithGoals = monthDays.filter((day) => !day.isFuture && day.total > 0);
      const average =
        daysWithGoals.length > 0
          ? Math.round(daysWithGoals.reduce((sum, day) => sum + day.percentage, 0) / daysWithGoals.length)
          : 0;

      return {
        label: formatter.format(new Date(year, monthIndex, 1)),
        average,
      };
    });
  }, [summary?.days, year]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.contentContainer, isDesktop && styles.contentDesktop]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.section, isDesktop && styles.sectionDesktop]}>
        <GestureDetector gesture={pages.createGesture()} touchAction="pan-y">
          <View style={[styles.hero, isDesktop && styles.columnMain]}>
            <PeriodNav
              prevLabel="Vorheriges Jahr"
              nextLabel="Nächstes Jahr"
              onPrev={() => move(-1)}
              onNext={() => move(1)}
              canNext={canNext}
            >
              <Text style={styles.heroTitle}>Jahr {year}</Text>
            </PeriodNav>
            <Animated.View style={[styles.heroSection, pages.style]}>
              <View style={styles.heroText}>
                <Text style={styles.heroSubtitle}>Deine Disziplin als Jahresbild.</Text>
              </View>
              <View style={styles.heroRing}>
                <ProgressRing progress={average} size={132} strokeWidth={10} />
                <View style={styles.heroRingCenter}>
                  <CountUp value={average} suffix="%" style={styles.heroRingValue} />
                </View>
              </View>
            </Animated.View>
          </View>
        </GestureDetector>

        <View style={[styles.statsGrid, isDesktop && styles.columnMain]}>
          <StatCard
            icon="checkbox-marked-circle-outline"
            label="Erfüllte Ziele"
            value={`${summary?.totalCompleted ?? 0}`}
          />
          <StatCard icon="fire" label="Aktuelle Streak" value={`${summary?.currentStreak ?? 0}`} />
          <StatCard icon="trophy-outline" label="Beste Streak" value={`${summary?.bestStreak ?? 0}`} />
        </View>
      </View>
      <View style={styles.heatmapCard}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.cardTitle}>Jahresübersicht</Text>
            <Text style={styles.cardSubtitle} accessibilityLiveRegion="polite">
              {pickedText}
            </Text>
          </View>
          <Text style={styles.cardValue}>
            {summary?.perfectDays ?? 0} {summary?.perfectDays === 1 ? 'perfekter Tag' : 'perfekte Tage'}
          </Text>
        </View>

        <ScrollView
          ref={heatmapRef}
          horizontal
          onLayout={(event) => setHeatmapWidth(event.nativeEvent.layout.width)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={isDesktop && styles.heatmapDesktop}
        >
          <View style={[styles.heatmap, isDesktop && styles.heatmapGrow]}>
            {weeks.map((week, weekIndex) => (
              <PopIn key={`week-${weekIndex}`} shown={visible} delay={weekIndex * 11} style={styles.weekColumn}>
                {Array.from({ length: 7 }, (_, dayIndex) => {
                  const day = week[dayIndex] ?? null;
                  return (
                    <Pressable
                      key={day?.date ?? `empty-${weekIndex}-${dayIndex}`}
                      disabled={!day || day.isFuture}
                      onPress={() => setPicked(day)}
                      style={[
                        styles.dot,
                        isDesktop && styles.dotDesktop,
                        day ? getDotStyle(day.level) : styles.dotEmpty,
                        day && picked?.date === day.date ? styles.dotPicked : null,
                      ]}
                    />
                  );
                })}
              </PopIn>
            ))}
          </View>
        </ScrollView>

        <View style={styles.legend}>
          <Text style={styles.legendText}>Weniger</Text>
          <View style={styles.legendDots}>
            <View style={[styles.legendDot, styles.dotNone]} />
            <View style={[styles.legendDot, styles.dotLow]} />
            <View style={[styles.legendDot, styles.dotMid]} />
            <View style={[styles.legendDot, styles.dotPerfect]} />
          </View>
          <Text style={styles.legendText}>Mehr</Text>
        </View>
      </View>

      <View style={[styles.section, isDesktop && styles.sectionDesktop]}>
        <View style={[styles.monthCard, isDesktop && styles.columnWide]}>
          <View style={styles.cardHeader}>
            <View>
              <Text style={styles.cardTitle}>Monate</Text>
              <Text style={styles.cardSubtitle}>Durchschnitt pro Monat</Text>
            </View>
          </View>
          <View style={styles.monthBars}>
            {monthBars.map((month, index) => (
              <View key={month.label} style={styles.monthBarColumn}>
                <View style={styles.monthTrack}>
                  <GrowBar
                    vertical
                    percent={visible ? Math.max(month.average, 4) : 0}
                    delay={index * 40}
                    style={styles.monthFill}
                  />
                </View>
                <Text style={styles.monthLabel}>{month.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.bestMonthsCard, isDesktop && styles.columnMain]}>
          <Text style={styles.cardTitle}>Beste Monate</Text>
          {summary?.bestMonths.length ? (
            <View style={styles.bestMonthList}>
              {summary.bestMonths.map((month) => (
                <View key={month.monthIndex} style={styles.bestMonthPill}>
                  <Text style={styles.bestMonthLabel}>{month.label}</Text>
                  <Text style={styles.bestMonthValue}>{month.average}%</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>Noch keine Jahresdaten vorhanden.</Text>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

/** Breite eines Punkts samt Abstand, siehe styles.dot und styles.heatmap */
const WEEK_WIDTH = 15;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.warmBackground,
  },
  contentContainer: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: Spacing.marginMain,
    paddingTop: 108,
    paddingBottom: 40,
    gap: Spacing.gutterCard,
  },
  contentDesktop: {
    maxWidth: DESKTOP_CONTENT_WIDTH,
    paddingHorizontal: 32,
  },
  section: {
    gap: Spacing.gutterCard,
  },
  sectionDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 24,
  },
  columnMain: {
    flex: 1,
    minWidth: 0,
  },
  columnWide: {
    flex: 1.6,
    minWidth: 0,
  },
  heatmapDesktop: {
    flexGrow: 1,
  },
  heatmapGrow: {
    flex: 1,
    justifyContent: 'space-between',
  },
  dotDesktop: {
    width: 13,
    height: 13,
  },
  hero: {
    gap: 6,
  },
  heroSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    marginBottom: 4,
  },
  heroText: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontSize: FontSizes.h2,
    fontWeight: '800',
    color: Colors.onBackground,
    letterSpacing: 0,
    textAlign: 'center',
  },
  heroSubtitle: {
    marginTop: 6,
    fontSize: FontSizes.bodyMd,
    color: Colors.onSurfaceVariant,
    lineHeight: 23,
    letterSpacing: 0,
  },
  heroRing: {
    width: 142,
    height: 142,
    borderRadius: 71,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 250, 243, 0.32)',
  },
  heroRingCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  heroRingValue: {
    fontSize: FontSizes.h3,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minHeight: 124,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surfaceContainerLowest,
    padding: 13,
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
  heatmapCard: {
    borderRadius: Radii.xl,
    padding: 18,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  monthCard: {
    borderRadius: Radii.xl,
    padding: 18,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  bestMonthsCard: {
    borderRadius: Radii.lg,
    padding: 18,
    backgroundColor: Colors.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: Colors.outlineSoft,
    ...Shadows.soft,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: FontSizes.bodyLg,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  cardSubtitle: {
    marginTop: 3,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  cardValue: {
    maxWidth: 118,
    textAlign: 'right',
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  heatmap: {
    flexDirection: 'row',
    gap: 4,
    paddingBottom: 4,
  },
  weekColumn: {
    gap: 4,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 4,
  },
  dotPicked: {
    transform: [{ scale: 1.45 }],
    borderWidth: 2,
    borderColor: Colors.brandDeep,
  },
  dotEmpty: {
    backgroundColor: 'transparent',
  },
  dotFuture: {
    backgroundColor: Colors.surfaceContainerHigh,
    opacity: 0.5,
  },
  dotNone: {
    backgroundColor: Colors.surfaceContainerHigh,
  },
  dotLow: {
    backgroundColor: 'rgba(137, 215, 165, 0.35)',
  },
  dotMid: {
    backgroundColor: 'rgba(56, 133, 90, 0.58)',
  },
  dotGood: {
    backgroundColor: 'rgba(26, 107, 67, 0.78)',
  },
  dotPerfect: {
    backgroundColor: Colors.primary,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 18,
  },
  legendText: {
    fontSize: FontSizes.navLabel,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    opacity: 0.7,
    letterSpacing: 0,
  },
  legendDots: {
    flexDirection: 'row',
    gap: 4,
  },
  legendDot: {
    width: 14,
    height: 14,
    borderRadius: 5,
  },
  monthBars: {
    height: 150,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
  },
  monthBarColumn: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  monthTrack: {
    flex: 1,
    width: '100%',
    maxWidth: 20,
    borderRadius: 8,
    backgroundColor: Colors.surfaceContainerHigh,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  monthFill: {
    width: '100%',
    borderRadius: 8,
    backgroundColor: Colors.primary,
  },
  monthLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
  bestMonthList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  bestMonthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radii.pill,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bestMonthLabel: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0,
  },
  bestMonthValue: {
    fontSize: FontSizes.labelMd,
    fontWeight: '800',
    color: Colors.onSurface,
    letterSpacing: 0,
  },
  emptyText: {
    marginTop: 10,
    fontSize: FontSizes.labelMd,
    color: Colors.onSurfaceVariant,
    letterSpacing: 0,
  },
});
