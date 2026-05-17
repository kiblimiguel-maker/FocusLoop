import * as SQLite from 'expo-sqlite';
import { getLocalTimestamp, toDateKey } from '../utils/dates';
import type { GoalEntryRecord, GoalRecord, GoalWithEntry } from './types';

export type { GoalEntryRecord, GoalRecord, GoalWithEntry };

const DB_NAME = 'goals.db';
const DEFAULT_ICON = 'target';
const DEFAULT_COLOR = '#38855a';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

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

async function getNativeDb() {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  return dbPromise;
}

async function columnExists(table: string, column: string) {
  const db = await getNativeDb();
  const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table});`);
  return rows.some((row) => row.name === column);
}

async function addColumnIfMissing(table: string, column: string, definition: string) {
  const exists = await columnExists(table, column);
  if (!exists) {
    const db = await getNativeDb();
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${definition};`);
  }
}

export async function initDB() {
  const db = await getNativeDb();

  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT,
      target_count INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      goal_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      completed INTEGER DEFAULT 0,
      current_count INTEGER DEFAULT 0,
      FOREIGN KEY (goal_id) REFERENCES goals (id) ON DELETE CASCADE
    );
  `);

  await addColumnIfMissing('goals', 'icon', `icon TEXT DEFAULT '${DEFAULT_ICON}'`);
  await addColumnIfMissing('goals', 'color', `color TEXT DEFAULT '${DEFAULT_COLOR}'`);
  await addColumnIfMissing('goals', 'sort_order', 'sort_order INTEGER DEFAULT 0');
  await addColumnIfMissing('goals', 'updated_at', 'updated_at TEXT');
  await addColumnIfMissing('goals', 'archived_at', 'archived_at TEXT');
  await addColumnIfMissing('goal_entries', 'completed_at', 'completed_at TEXT');
  await addColumnIfMissing('goal_entries', 'created_at', 'created_at TEXT');
  await addColumnIfMissing('goal_entries', 'updated_at', 'updated_at TEXT');

  const now = getLocalTimestamp();
  await db.runAsync('UPDATE goals SET updated_at = COALESCE(updated_at, created_at, ?);', [now]);
  await db.runAsync('UPDATE goal_entries SET created_at = COALESCE(created_at, ?);', [now]);
  await db.runAsync('UPDATE goal_entries SET updated_at = COALESCE(updated_at, created_at, ?);', [now]);
  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_goals_active_date ON goals(created_at, archived_at);
    CREATE INDEX IF NOT EXISTS idx_goal_entries_date ON goal_entries(date);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_goal_entries_goal_date ON goal_entries(goal_id, date);
  `);
}

export async function getGoalsForDate(date: string): Promise<GoalWithEntry[]> {
  const db = await getNativeDb();
  const rows = await db.getAllAsync(
    `
      SELECT
        g.id,
        g.title,
        g.category,
        g.target_count,
        g.icon,
        g.color,
        g.sort_order,
        g.created_at,
        g.updated_at,
        g.archived_at,
        e.id AS entry_id,
        e.completed,
        e.current_count,
        e.completed_at
      FROM goals g
      LEFT JOIN goal_entries e
        ON e.goal_id = g.id AND e.date = ?
      WHERE substr(g.created_at, 1, 10) <= ?
        AND (g.archived_at IS NULL OR substr(g.archived_at, 1, 10) > ?)
      ORDER BY g.sort_order ASC, g.created_at ASC;
    `,
    [date, date, date]
  );

  return rows.map((row: any) => ({
    ...normalizeGoal(row),
    entry_id: row.entry_id ? String(row.entry_id) : undefined,
    completed: Boolean(Number(row.completed ?? 0)),
    current_count: Number(row.current_count ?? 0),
    completed_at: row.completed_at ? String(row.completed_at) : null,
  }));
}

export async function getAllGoals(includeArchived = true): Promise<GoalRecord[]> {
  const db = await getNativeDb();
  const rows = await db.getAllAsync(
    `
      SELECT id, title, category, target_count, icon, color, sort_order, created_at, updated_at, archived_at
      FROM goals
      ${includeArchived ? '' : 'WHERE archived_at IS NULL'}
      ORDER BY sort_order ASC, created_at ASC;
    `
  );
  return rows.map(normalizeGoal);
}

export async function getEntriesBetween(startDate: string, endDate: string): Promise<GoalEntryRecord[]> {
  const db = await getNativeDb();
  const rows = await db.getAllAsync(
    `
      SELECT id, goal_id, date, completed, current_count, completed_at, created_at, updated_at
      FROM goal_entries
      WHERE date >= ? AND date <= ?
      ORDER BY date ASC;
    `,
    [startDate, endDate]
  );
  return rows.map(normalizeEntry);
}

export async function createGoal(input: {
  title: string;
  category?: string;
  icon?: string;
  color?: string;
}) {
  const now = getLocalTimestamp();
  const db = await getNativeDb();
  const orderRow = await db.getFirstAsync<{ next_order: number }>(
    'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order FROM goals;'
  );

  await db.runAsync(
    `
      INSERT INTO goals (title, category, target_count, icon, color, sort_order, created_at, updated_at, archived_at)
      VALUES (?, ?, 1, ?, ?, ?, ?, ?, NULL);
    `,
    [
      input.title.trim(),
      input.category?.trim() ?? '',
      input.icon ?? DEFAULT_ICON,
      input.color ?? DEFAULT_COLOR,
      orderRow?.next_order ?? 0,
      now,
      now,
    ]
  );
}

export async function updateGoal(
  goalId: string,
  input: { title: string; category?: string; icon?: string; color?: string }
) {
  const now = getLocalTimestamp();
  const db = await getNativeDb();
  await db.runAsync(
    `
      UPDATE goals
      SET title = ?, category = ?, icon = ?, color = ?, updated_at = ?
      WHERE id = ?;
    `,
    [
      input.title.trim(),
      input.category?.trim() ?? '',
      input.icon ?? DEFAULT_ICON,
      input.color ?? DEFAULT_COLOR,
      now,
      goalId,
    ]
  );
}

export async function archiveGoal(goalId: string) {
  const now = getLocalTimestamp();
  const db = await getNativeDb();
  await db.runAsync('UPDATE goals SET archived_at = ?, updated_at = ? WHERE id = ?;', [
    now,
    now,
    goalId,
  ]);
}

export async function setGoalCompleted(goalId: string, date: string, completed: boolean) {
  const now = getLocalTimestamp();
  const completedValue = completed ? 1 : 0;
  const completedAt = completed ? now : null;
  const db = await getNativeDb();

  await db.runAsync(
    `
      INSERT INTO goal_entries (goal_id, date, completed, current_count, completed_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(goal_id, date) DO UPDATE SET
        completed = excluded.completed,
        current_count = excluded.current_count,
        completed_at = excluded.completed_at,
        updated_at = excluded.updated_at;
    `,
    [goalId, date, completedValue, completedValue, completedAt, now, now]
  );
}

export async function clearAllLocalData() {
  const db = await getNativeDb();
  await db.execAsync('DELETE FROM goal_entries; DELETE FROM goals;');
}

export function isActiveOn(goal: GoalRecord, date = toDateKey()) {
  const createdDate = goal.created_at.slice(0, 10);
  const archivedDate = goal.archived_at?.slice(0, 10) ?? null;
  return createdDate <= date && (!archivedDate || archivedDate > date);
}
