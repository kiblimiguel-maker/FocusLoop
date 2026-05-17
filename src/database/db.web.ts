import { getLocalTimestamp, toDateKey } from '../utils/dates';
import type { GoalEntryRecord, GoalRecord, GoalWithEntry } from './types';

export type { GoalEntryRecord, GoalRecord, GoalWithEntry };

interface WebStorageShape {
  version: number;
  nextId: number;
  goals: GoalRecord[];
  entries: GoalEntryRecord[];
}

const WEB_KEY = 'focus_goal_tracker_v2';
const DEFAULT_ICON = 'target';
const DEFAULT_COLOR = '#38855a';

let memoryStorage = createEmptyStorage();

function createEmptyStorage(): WebStorageShape {
  return {
    version: 2,
    nextId: 1,
    goals: [],
    entries: [],
  };
}

function normalizeGoal(row: any): GoalRecord {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    category: String(row.category ?? ''),
    target_count: Number(row.target_count ?? 1),
    icon: String(row.icon ?? DEFAULT_ICON),
    color: String(row.color ?? DEFAULT_COLOR),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at ?? getLocalTimestamp()),
    updated_at: String(row.updated_at ?? row.created_at ?? getLocalTimestamp()),
    archived_at: row.archived_at ? String(row.archived_at) : null,
  };
}

function normalizeEntry(row: any): GoalEntryRecord {
  return {
    id: String(row.id),
    goal_id: String(row.goal_id),
    date: String(row.date),
    completed: Boolean(Number(row.completed ?? 0)),
    current_count: Number(row.current_count ?? 0),
    completed_at: row.completed_at ? String(row.completed_at) : null,
    created_at: String(row.created_at ?? getLocalTimestamp()),
    updated_at: String(row.updated_at ?? row.created_at ?? getLocalTimestamp()),
  };
}

function readWebStorage(): WebStorageShape {
  if (typeof window === 'undefined') {
    return memoryStorage;
  }

  try {
    const raw = window.localStorage.getItem(WEB_KEY);
    if (!raw) return createEmptyStorage();
    const parsed = JSON.parse(raw) as Partial<WebStorageShape>;

    return {
      version: 2,
      nextId: Number(parsed.nextId ?? 1),
      goals: Array.isArray(parsed.goals) ? parsed.goals.map(normalizeGoal) : [],
      entries: Array.isArray(parsed.entries) ? parsed.entries.map(normalizeEntry) : [],
    };
  } catch {
    return createEmptyStorage();
  }
}

function writeWebStorage(storage: WebStorageShape) {
  if (typeof window === 'undefined') {
    memoryStorage = storage;
    return;
  }

  window.localStorage.setItem(WEB_KEY, JSON.stringify(storage));
}

export async function initDB() {
  writeWebStorage(readWebStorage());
}

export function isActiveOn(goal: GoalRecord, date = toDateKey()) {
  const createdDate = goal.created_at.slice(0, 10);
  const archivedDate = goal.archived_at?.slice(0, 10) ?? null;
  return createdDate <= date && (!archivedDate || archivedDate > date);
}

export async function getGoalsForDate(date: string): Promise<GoalWithEntry[]> {
  const storage = readWebStorage();
  return storage.goals
    .filter((goal) => isActiveOn(goal, date))
    .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at))
    .map((goal) => {
      const entry = storage.entries.find((item) => item.goal_id === goal.id && item.date === date);
      return {
        ...goal,
        entry_id: entry?.id,
        completed: entry?.completed ?? false,
        current_count: entry?.current_count ?? 0,
        completed_at: entry?.completed_at ?? null,
      };
    });
}

export async function getAllGoals(includeArchived = true): Promise<GoalRecord[]> {
  const storage = readWebStorage();
  return storage.goals
    .filter((goal) => includeArchived || !goal.archived_at)
    .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}

export async function getEntriesBetween(startDate: string, endDate: string): Promise<GoalEntryRecord[]> {
  const storage = readWebStorage();
  return storage.entries
    .filter((entry) => entry.date >= startDate && entry.date <= endDate)
    .map(normalizeEntry);
}

export async function createGoal(input: {
  title: string;
  category?: string;
  icon?: string;
  color?: string;
}) {
  const storage = readWebStorage();
  const now = getLocalTimestamp();
  const goal: GoalRecord = {
    id: String(storage.nextId),
    title: input.title.trim(),
    category: input.category?.trim() ?? '',
    target_count: 1,
    icon: input.icon ?? DEFAULT_ICON,
    color: input.color ?? DEFAULT_COLOR,
    sort_order: storage.goals.length,
    created_at: now,
    updated_at: now,
    archived_at: null,
  };

  writeWebStorage({
    ...storage,
    nextId: storage.nextId + 1,
    goals: [...storage.goals, goal],
  });
}

export async function updateGoal(
  goalId: string,
  input: { title: string; category?: string; icon?: string; color?: string }
) {
  const storage = readWebStorage();
  const now = getLocalTimestamp();
  writeWebStorage({
    ...storage,
    goals: storage.goals.map((goal) =>
      goal.id === goalId
        ? {
            ...goal,
            title: input.title.trim(),
            category: input.category?.trim() ?? '',
            icon: input.icon ?? DEFAULT_ICON,
            color: input.color ?? DEFAULT_COLOR,
            updated_at: now,
          }
        : goal
    ),
  });
}

export async function archiveGoal(goalId: string) {
  const storage = readWebStorage();
  const now = getLocalTimestamp();
  writeWebStorage({
    ...storage,
    goals: storage.goals.map((goal) =>
      goal.id === goalId ? { ...goal, archived_at: now, updated_at: now } : goal
    ),
  });
}

export async function setGoalCompleted(goalId: string, date: string, completed: boolean) {
  const storage = readWebStorage();
  const now = getLocalTimestamp();
  const completedValue = completed ? 1 : 0;
  const completedAt = completed ? now : null;
  const existing = storage.entries.find((entry) => entry.goal_id === goalId && entry.date === date);

  if (existing) {
    writeWebStorage({
      ...storage,
      entries: storage.entries.map((entry) =>
        entry.id === existing.id
          ? {
              ...entry,
              completed,
              current_count: completedValue,
              completed_at: completedAt,
              updated_at: now,
            }
          : entry
      ),
    });
    return;
  }

  const entry: GoalEntryRecord = {
    id: String(storage.nextId),
    goal_id: goalId,
    date,
    completed,
    current_count: completedValue,
    completed_at: completedAt,
    created_at: now,
    updated_at: now,
  };

  writeWebStorage({
    ...storage,
    nextId: storage.nextId + 1,
    entries: [...storage.entries, entry],
  });
}

export async function clearAllLocalData() {
  writeWebStorage(createEmptyStorage());
}
