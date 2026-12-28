import { create } from 'zustand';
import {
  GoalRecord,
  GoalWithEntry,
  RepositoryStatus,
  archiveGoal,
  createGoal,
  getAllGoals,
  getEntriesBetween,
  getGoalsForDate,
  getRepositoryStatus,
  initDB,
  isActiveOn,
  setRepositoryUser,
  reorderGoals as saveOrder,
  setGoalProgress,
  syncCloudData,
  updateGoal,
} from '../database/db';
import {
  DAYS_SHORT_DE,
  addDays,
  clampPercent,
  getElapsedDates,
  getMonthDates,
  getMonday,
  getWeekDates,
  getYearDates,
  parseDateKey,
  toDateKey,
} from '../utils/dates';
import { normalizeGoalInput } from '../utils/goalValidation';
import { calculateConsistency, calculateGoalProgress, stepGoal } from '../utils/progress';

export type Goal = GoalRecord;
export type { GoalWithEntry };

export interface GoalInput {
  title: string;
  category?: string;
  icon?: string;
  color?: string;
  target_count?: number;
}

export interface DayProgress {
  date: string;
  label: string;
  completed: number;
  total: number;
  percentage: number;
  level: number;
  isFuture: boolean;
  isPerfect: boolean;
}

export interface WeekSummary {
  startDate: string;
  endDate: string;
  days: DayProgress[];
  average: number;
  bestDay: DayProgress | null;
  completed: number;
  total: number;
}

export interface MonthSummary {
  year: number;
  monthIndex: number;
  days: DayProgress[];
  average: number;
  bestStreak: number;
  bestDay: DayProgress | null;
  completed: number;
  total: number;
}

export interface MonthPerformance {
  monthIndex: number;
  label: string;
  average: number;
}

export interface YearSummary {
  year: number;
  days: DayProgress[];
  average: number;
  bestStreak: number;
  currentStreak: number;
  totalCompleted: number;
  totalTargets: number;
  perfectDays: number;
  bestMonths: MonthPerformance[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number;
}

export interface ProductivityInsight {
  title: string;
  body: string;
  tone: 'calm' | 'success' | 'focus';
}

interface GoalState {
  goals: GoalWithEntry[];
  currentDate: string;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  userId: string | null;
  syncStatus: RepositoryStatus | null;

  initialize: () => Promise<void>;
  setUserScope: (userId: string | null) => Promise<void>;
  /** Letzter Abgleich ist fehlgeschlagen, etwa ohne Internet. */
  syncFailed: boolean;
  syncNow: () => Promise<void>;
  /** Regelmäßiger, leiser Abgleich im Hintergrund. */
  syncQuietly: () => Promise<void>;
  showLatest: () => Promise<void>;
  loadGoals: (date?: string) => Promise<void>;
  addGoal: (input: GoalInput) => Promise<void>;
  updateGoal: (goalId: string, input: GoalInput) => Promise<void>;
  /** Ohne `step` wie Antippen: weiterzählen, oder bei geschafften Zielen einen Schritt zurück. */
  stepGoal: (goalId: string, step?: 1 | -1) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  restoreGoal: (goalId: string) => Promise<void>;
  reorderGoals: (orderedIds: string[]) => Promise<void>;
  setCurrentDate: (date: string) => Promise<void>;
  refreshTodayIfNeeded: () => Promise<void>;

  getDayProgress: (date?: string) => Promise<DayProgress>;
  getRecentDays: (dates: string[]) => Promise<DayProgress[]>;
  getCurrentStreak: (date?: string) => Promise<number>;
  getWeekSummary: (date?: string) => Promise<WeekSummary>;
  getMonthSummary: (year?: number, monthIndex?: number) => Promise<MonthSummary>;
  getYearSummary: (year?: number) => Promise<YearSummary>;

  getWeekData: () => Promise<{ day: string; value: number }[]>;
  getMonthData: () => Promise<{ day: number; level: number }[]>;
  getYearStats: () => Promise<{
    totalSessions: number;
    longestStreak: number;
    consistency: number;
  }>;
  getAchievements: () => Promise<Achievement[]>;
  getInsight: () => Promise<ProductivityInsight>;
}

function levelForDay(total: number, percentage: number, isFuture: boolean) {
  if (isFuture) return -1;
  if (total === 0 || percentage === 0) return 0;
  if (percentage < 34) return 1;
  if (percentage < 67) return 2;
  if (percentage < 100) return 3;
  return 4;
}

function makeEntryKey(goalId: string, date: string) {
  return `${goalId}:${date}`;
}

function getPerformanceForDates(
  allGoals: GoalRecord[],
  entries: Awaited<ReturnType<typeof getEntriesBetween>>,
  dates: string[],
  referenceDate = toDateKey()
): DayProgress[] {
  const entryMap = new Map(entries.map((entry) => [makeEntryKey(entry.goal_id, entry.date), entry]));

  return dates.map((date) => {
    const activeGoals = allGoals.filter((goal) => isActiveOn(goal, date));
    const completed = activeGoals.reduce((sum, goal) => {
      const entry = entryMap.get(makeEntryKey(goal.id, date));
      return sum + (entry?.completed ? 1 : 0);
    }, 0);
    const total = activeGoals.length;
    const percentage = calculateGoalProgress(completed, total);
    const isFuture = date > referenceDate;

    return {
      date,
      label: '',
      completed,
      total,
      percentage,
      level: levelForDay(total, percentage, isFuture),
      isFuture,
      isPerfect: total > 0 && completed === total,
    };
  });
}

function averageProgress(days: DayProgress[]) {
  const daysWithGoals = days.filter((day) => !day.isFuture && day.total > 0);
  if (daysWithGoals.length === 0) return 0;
  return clampPercent(
    daysWithGoals.reduce((sum, day) => sum + day.percentage, 0) / daysWithGoals.length
  );
}

function getBestDay(days: DayProgress[]) {
  const elapsed = days.filter((day) => !day.isFuture && day.total > 0);
  if (elapsed.length === 0) return null;

  return elapsed.reduce((best, day) => {
    if (day.percentage > best.percentage) return day;
    if (day.percentage === best.percentage && day.completed > best.completed) return day;
    return best;
  }, elapsed[0]);
}

function getBestStreak(days: DayProgress[]) {
  let best = 0;
  let current = 0;

  days.forEach((day) => {
    if (!day.isFuture && day.isPerfect) {
      current += 1;
      best = Math.max(best, current);
    } else if (!day.isFuture && day.total > 0) {
      current = 0;
    }
  });

  return best;
}

async function getRangePerformance(startDate: string, endDate: string, dates: string[]) {
  const [allGoals, entries] = await Promise.all([getAllGoals(true), getEntriesBetween(startDate, endDate)]);
  return getPerformanceForDates(allGoals, entries, dates);
}

const STREAK_LOOKBACK_DAYS = 730;

let followToday = true;

export const useGoalStore = create<GoalState>((set, get) => ({
  goals: [],
  currentDate: toDateKey(),
  initialized: false,
  loading: false,
  error: null,
  userId: null,
  syncStatus: null,
  syncFailed: false,

  initialize: async () => {
    if (get().initialized) return;

    set({ loading: true, error: null });
    try {
      await initDB();
      set({ syncStatus: await getRepositoryStatus() });
      await get().loadGoals(toDateKey());
      set({ initialized: true, loading: false });
    } catch (error) {
      console.error('Failed to initialize local data store', error);
      set({
        error: 'Die lokalen Daten konnten nicht geladen werden.',
        initialized: true,
        loading: false,
      });
    }
  },

  setUserScope: async (userId) => {
    followToday = true;
    setRepositoryUser(userId);
    set({ userId, initialized: false, loading: true, error: null });
    await initDB();

    // Gibt es schon Daten auf dem Gerät, sofort zeigen und im Hintergrund abgleichen
    const { lastSyncedAt } = await getRepositoryStatus();
    const firstSync = get().syncNow();
    if (!lastSyncedAt) await firstSync;
    if (get().userId !== userId) return;
    await get().loadGoals(toDateKey());
    set({ initialized: true, loading: false });
  },

  syncNow: async () => {
    try {
      await syncCloudData();
      set({ syncFailed: false, error: null });
    } catch (error) {
      console.warn('Sync failed', error);
      set({
        syncFailed: true,
        error: 'Synchronisation fehlgeschlagen. Änderungen werden später erneut gesendet.',
      });
    }
    await get().showLatest();
  },

  syncQuietly: async () => {
    let changed = false;
    try {
      changed = await syncCloudData({ onlyIfChanged: true });
      if (get().syncFailed) set({ syncFailed: false, error: null });
    } catch {
      if (!get().syncFailed) set({ syncFailed: true });
    }

    if (changed) {
      await get().showLatest();
      return;
    }
    const [shown, next] = [get().syncStatus, await getRepositoryStatus()];
    const minute = (status: RepositoryStatus | null) => status?.lastSyncedAt?.slice(0, 16);
    if (shown?.pendingCount !== next.pendingCount || minute(shown) !== minute(next)) {
      set({ syncStatus: next });
    }
  },

  // Ohne Ladeanzeige, und nur wenn inzwischen kein anderer Tag gewählt wurde
  showLatest: async () => {
    const date = get().currentDate;
    const [goals, syncStatus] = await Promise.all([getGoalsForDate(date), getRepositoryStatus()]);
    set(get().currentDate === date ? { goals, syncStatus } : { syncStatus });
  },

  loadGoals: async (date = get().currentDate) => {
    set({ loading: true, error: null });
    try {
      const goals = await getGoalsForDate(date);
      const syncStatus = await getRepositoryStatus();
      set({ goals, currentDate: date, syncStatus, loading: false });
    } catch (error) {
      console.error('Failed to load goals', error);
      set({ error: 'Ziele konnten nicht geladen werden.', loading: false });
    }
  },

  addGoal: async (input) => {
    const sanitizedInput = normalizeGoalInput(input);

    if (!sanitizedInput) {
      set({ error: 'Bitte gib einen kurzen Namen für das Ziel ein.' });
      return;
    }

    await createGoal(sanitizedInput);
    await get().showLatest();
    void get().syncNow();
  },

  updateGoal: async (goalId, input) => {
    const sanitizedInput = normalizeGoalInput(input);
    if (!sanitizedInput) {
      set({ error: 'Bitte gib einen kurzen Namen für das Ziel ein.' });
      return;
    }

    await updateGoal(goalId, sanitizedInput);
    await get().showLatest();
    void get().syncNow();
  },

  stepGoal: async (goalId, step) => {
    const { currentDate, goals } = get();
    const target = goals.find((goal) => goal.id === goalId);
    if (!target) return;
    const { count, completed } = stepGoal(target, step);

    set({
      goals: goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              completed,
              current_count: count,
              completed_at: completed ? new Date().toISOString() : null,
            }
          : goal
      ),
    });

    try {
      await setGoalProgress(goalId, currentDate, count, completed);
      await get().showLatest();
      void get().syncNow();
    } catch (error) {
      console.error('Failed to toggle goal', error);
      await get().loadGoals(currentDate);
      set({ error: 'Ziel konnte nicht aktualisiert werden.' });
    }
  },

  deleteGoal: async (goalId) => {
    await archiveGoal(goalId);
    await get().showLatest();
    void get().syncNow();
  },

  restoreGoal: async (goalId) => {
    await archiveGoal(goalId, false);
    await get().showLatest();
    void get().syncNow();
  },

  reorderGoals: async (orderedIds) => {
    set({
      goals: [...get().goals].sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id)),
    });
    await saveOrder(orderedIds);
    await get().showLatest();
    void get().syncNow();
  },

  setCurrentDate: async (date) => {
    followToday = date === toDateKey();
    await get().loadGoals(date);
  },

  refreshTodayIfNeeded: async () => {
    const today = toDateKey();
    if (followToday && today !== get().currentDate) {
      await get().setCurrentDate(today);
    }
  },

  getDayProgress: async (date = get().currentDate) => {
    const days = await getRangePerformance(date, date, [date]);
    return days[0];
  },

  getRecentDays: (dates) => getRangePerformance(dates[0], dates[dates.length - 1], dates),

  getCurrentStreak: async (date = toDateKey()) => {
    // Über den Jahreswechsel hinweg zählen, sonst beginnt jede Serie am 1. Januar neu
    const dates = Array.from({ length: STREAK_LOOKBACK_DAYS }, (_, index) =>
      addDays(date, index - STREAK_LOOKBACK_DAYS + 1)
    );
    const days = await getRangePerformance(dates[0], date, dates);
    const today = days[days.length - 1];
    let cursor = today?.isPerfect ? days.length - 1 : days.length - 2;
    let streak = 0;

    while (cursor >= 0) {
      const day = days[cursor];
      if (!day.isPerfect) break;
      streak += 1;
      cursor -= 1;
    }

    return streak;
  },

  getWeekSummary: async (date = get().currentDate) => {
    const weekDates = getWeekDates(date);
    const days = await getRangePerformance(weekDates[0], weekDates[6], weekDates);
    const labeledDays = days.map((day, index) => ({ ...day, label: DAYS_SHORT_DE[index] }));
    const elapsed = labeledDays.filter((day) => !day.isFuture);

    return {
      startDate: weekDates[0],
      endDate: weekDates[6],
      days: labeledDays,
      average: averageProgress(labeledDays),
      bestDay: getBestDay(labeledDays),
      completed: elapsed.reduce((sum, day) => sum + day.completed, 0),
      total: elapsed.reduce((sum, day) => sum + day.total, 0),
    };
  },

  getMonthSummary: async (year = new Date().getFullYear(), monthIndex = new Date().getMonth()) => {
    const dates = getMonthDates(year, monthIndex);
    const days = await getRangePerformance(dates[0], dates[dates.length - 1], dates);
    const elapsed = days.filter((day) => !day.isFuture);

    return {
      year,
      monthIndex,
      days,
      average: averageProgress(days),
      bestStreak: getBestStreak(days),
      bestDay: getBestDay(days),
      completed: elapsed.reduce((sum, day) => sum + day.completed, 0),
      total: elapsed.reduce((sum, day) => sum + day.total, 0),
    };
  },

  getYearSummary: async (year = new Date().getFullYear()) => {
    const dates = getYearDates(year);
    const referenceDate = toDateKey();
    const elapsedDates = getElapsedDates(dates, referenceDate);
    const days = await getRangePerformance(dates[0], dates[dates.length - 1], dates);
    const elapsed = days.filter((day) => elapsedDates.includes(day.date) && day.total > 0);
    const monthFormatter = new Intl.DateTimeFormat('de-DE', { month: 'short' });

    const months: MonthPerformance[] = Array.from({ length: 12 }, (_, monthIndex) => {
      const monthDays = days.filter((day) => parseDateKey(day.date).getMonth() === monthIndex);
      return {
        monthIndex,
        label: monthFormatter.format(new Date(year, monthIndex, 1)),
        average: averageProgress(monthDays),
      };
    });

    return {
      year,
      days,
      average: averageProgress(days),
      bestStreak: getBestStreak(days),
      currentStreak: await get().getCurrentStreak(referenceDate),
      totalCompleted: elapsed.reduce((sum, day) => sum + day.completed, 0),
      totalTargets: elapsed.reduce((sum, day) => sum + day.total, 0),
      perfectDays: elapsed.filter((day) => day.isPerfect).length,
      bestMonths: months
        .filter((month) => month.average > 0)
        .sort((a, b) => b.average - a.average)
        .slice(0, 3),
    };
  },

  getWeekData: async () => {
    const summary = await get().getWeekSummary();
    return summary.days.map((day) => ({ day: day.label, value: day.percentage }));
  },

  getMonthData: async () => {
    const summary = await get().getMonthSummary();
    return summary.days.map((day) => ({
      day: parseDateKey(day.date).getDate(),
      level: day.level,
    }));
  },

  getYearStats: async () => {
    const summary = await get().getYearSummary();
    return {
      totalSessions: summary.totalCompleted,
      longestStreak: summary.bestStreak,
      consistency: calculateConsistency(
        summary.perfectDays,
        summary.days.filter((day) => !day.isFuture && day.total > 0).length
      ),
    };
  },

  getAchievements: async () => {
    const [yearSummary, streak] = await Promise.all([
      get().getYearSummary(),
      get().getCurrentStreak(),
    ]);

    const completed = yearSummary.totalCompleted;
    const perfectDays = yearSummary.perfectDays;

    return [
      {
        id: 'first-loop',
        title: 'Erster Loop',
        description: 'Schließe deinen ersten Tagesring.',
        icon: 'target',
        unlocked: completed >= 1,
        progress: Math.min(completed, 1),
      },
      {
        id: 'three-day-streak',
        title: '3-Tage-Fokus',
        description: 'Drei perfekte Tage in Folge.',
        icon: 'fire',
        unlocked: streak >= 3,
        progress: Math.min(streak / 3, 1),
      },
      {
        id: 'ten-perfect-days',
        title: 'Ruhige Konstanz',
        description: 'Zehn perfekte Tage im Jahr.',
        icon: 'leaf',
        unlocked: perfectDays >= 10,
        progress: Math.min(perfectDays / 10, 1),
      },
      {
        id: 'fifty-completions',
        title: 'Momentum',
        description: '50 erfüllte Ziele insgesamt.',
        icon: 'chart-timeline-variant',
        unlocked: completed >= 50,
        progress: Math.min(completed / 50, 1),
      },
    ];
  },

  getInsight: async () => {
    const [week, month] = await Promise.all([get().getWeekSummary(), get().getMonthSummary()]);
    if (week.average >= 85) {
      return {
        title: 'Starker Rhythmus',
        body: 'Diese Woche läuft sehr stabil. Halte die Ziele bewusst klein genug, damit der Loop leicht bleibt.',
        tone: 'success',
      };
    }

    if (month.bestStreak >= 3) {
      return {
        title: 'Deine Serie trägt',
        body: `Deine beste Monatsserie liegt bei ${month.bestStreak} Tagen. Ein klarer Abend-Check-in kann daraus Routine machen.`,
        tone: 'focus',
      };
    }

    return {
      title: 'Ein Loop reicht',
      body: 'Wähle heute einen kleinen Abschluss. Fortschritt entsteht, wenn der nächste Schritt leicht genug ist.',
      tone: 'calm',
    };
  },
}));
