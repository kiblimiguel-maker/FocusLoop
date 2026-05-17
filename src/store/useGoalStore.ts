import { create } from 'zustand';
import {
  GoalRecord,
  GoalWithEntry,
  archiveGoal,
  createGoal,
  getAllGoals,
  getEntriesBetween,
  getGoalsForDate,
  initDB,
  isActiveOn,
  setGoalCompleted,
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

export type Goal = GoalRecord;
export type { GoalWithEntry };

export interface GoalInput {
  title: string;
  category?: string;
  icon?: string;
  color?: string;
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

interface GoalState {
  goals: GoalWithEntry[];
  currentDate: string;
  initialized: boolean;
  loading: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  loadGoals: (date?: string) => Promise<void>;
  addGoal: (inputOrTitle: GoalInput | string, category?: string, targetCount?: number) => Promise<void>;
  updateGoal: (goalId: string, input: GoalInput) => Promise<void>;
  toggleGoalCompletion: (goalId: string, completed: boolean) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  setCurrentDate: (date: string) => Promise<void>;
  refreshTodayIfNeeded: () => Promise<void>;

  getDayProgress: (date?: string) => Promise<DayProgress>;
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
    const percentage = total > 0 ? clampPercent((completed / total) * 100) : 0;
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

export const useGoalStore = create<GoalState>((set, get) => ({
  goals: [],
  currentDate: toDateKey(),
  initialized: false,
  loading: false,
  error: null,

  initialize: async () => {
    if (get().initialized) return;

    set({ loading: true, error: null });
    try {
      await initDB();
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

  loadGoals: async (date = get().currentDate) => {
    set({ loading: true, error: null });
    try {
      const goals = await getGoalsForDate(date);
      set({ goals, currentDate: date, loading: false });
    } catch (error) {
      console.error('Failed to load goals', error);
      set({ error: 'Ziele konnten nicht geladen werden.', loading: false });
    }
  },

  addGoal: async (inputOrTitle, category = '') => {
    const input =
      typeof inputOrTitle === 'string'
        ? { title: inputOrTitle, category }
        : inputOrTitle;

    if (!input.title.trim()) return;

    await createGoal(input);
    await get().loadGoals(get().currentDate);
  },

  updateGoal: async (goalId, input) => {
    if (!input.title.trim()) return;

    await updateGoal(goalId, input);
    await get().loadGoals(get().currentDate);
  },

  toggleGoalCompletion: async (goalId, completed) => {
    const { currentDate, goals } = get();

    set({
      goals: goals.map((goal) =>
        goal.id === goalId
          ? {
              ...goal,
              completed,
              current_count: completed ? 1 : 0,
              completed_at: completed ? new Date().toISOString() : null,
            }
          : goal
      ),
    });

    try {
      await setGoalCompleted(goalId, currentDate, completed);
      await get().loadGoals(currentDate);
    } catch (error) {
      console.error('Failed to toggle goal', error);
      await get().loadGoals(currentDate);
      set({ error: 'Ziel konnte nicht aktualisiert werden.' });
    }
  },

  deleteGoal: async (goalId) => {
    await archiveGoal(goalId);
    await get().loadGoals(get().currentDate);
  },

  setCurrentDate: async (date) => {
    await get().loadGoals(date);
  },

  refreshTodayIfNeeded: async () => {
    const today = toDateKey();
    if (today !== get().currentDate) {
      await get().setCurrentDate(today);
    }
  },

  getDayProgress: async (date = get().currentDate) => {
    const days = await getRangePerformance(date, date, [date]);
    return days[0];
  },

  getCurrentStreak: async (date = toDateKey()) => {
    const year = parseDateKey(date).getFullYear();
    const dates = getYearDates(year).filter((day) => day <= date);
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
      consistency:
        summary.days.filter((day) => !day.isFuture && day.total > 0).length > 0
          ? clampPercent(
              (summary.perfectDays /
                summary.days.filter((day) => !day.isFuture && day.total > 0).length) *
                100
            )
          : 0,
    };
  },
}));
