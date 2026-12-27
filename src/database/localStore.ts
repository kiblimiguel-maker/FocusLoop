import * as Crypto from 'expo-crypto';
import { getLocalTimestamp, toDateKey } from '../utils/dates';
import { isSupabaseConfigured } from '../lib/env';
import { supabase } from '../lib/supabase';
import { appStorage, readJson, writeJson } from '../lib/storage';
import type { GoalEntryRecord, GoalRecord, GoalWithEntry, PendingMutation } from './types';

export type { Achievement, GoalEntryRecord, GoalRecord, GoalWithEntry, PendingMutation } from './types';

interface StorageShape {
  version: number;
  goals: GoalRecord[];
  entries: GoalEntryRecord[];
  pending: PendingMutation[];
  lastSyncedAt: string | null;
}

export interface RepositoryStatus {
  scope: string;
  userId: string | null;
  cloudEnabled: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
}

const DEFAULT_ICON = 'target';
const DEFAULT_COLOR = '#22c879';
const STORAGE_VERSION = 3;
const STORAGE_PREFIX = 'focusloop:v3';
const LEGACY_WEB_KEY = 'focus_goal_tracker_v2';
const REMOTE_COMPLETIONS_TABLE = 'daily_completions';

let activeUserId: string | null = null;
let activeScope = 'local';

function createEmptyStorage(): StorageShape {
  return {
    version: STORAGE_VERSION,
    goals: [],
    entries: [],
    pending: [],
    lastSyncedAt: null,
  };
}

function storageKey() {
  return `${STORAGE_PREFIX}:${activeScope}`;
}

function cloudAvailable() {
  return Boolean(isSupabaseConfigured && supabase && activeUserId);
}

function createId() {
  if (typeof Crypto.randomUUID === 'function') {
    return Crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function normalizeGoal(row: Partial<GoalRecord>): GoalRecord {
  return {
    id: String(row.id ?? createId()),
    user_id: row.user_id ?? activeUserId,
    title: String(row.title ?? ''),
    category: String(row.category ?? ''),
    target_count: Number(row.target_count ?? 1),
    icon: String(row.icon ?? DEFAULT_ICON),
    color: String(row.color ?? DEFAULT_COLOR),
    sort_order: Number(row.sort_order ?? 0),
    created_at: String(row.created_at ?? getLocalTimestamp()),
    updated_at: String(row.updated_at ?? row.created_at ?? getLocalTimestamp()),
    archived_at: row.archived_at ? String(row.archived_at) : null,
    deleted_at: row.deleted_at ? String(row.deleted_at) : null,
  };
}

function normalizeEntry(row: Partial<GoalEntryRecord>): GoalEntryRecord {
  return {
    id: String(row.id ?? createId()),
    user_id: row.user_id ?? activeUserId,
    goal_id: String(row.goal_id ?? ''),
    date: String(row.date),
    completed: Boolean(row.completed),
    current_count: Number(row.current_count ?? 0),
    completed_at: row.completed_at ? String(row.completed_at) : null,
    created_at: String(row.created_at ?? getLocalTimestamp()),
    updated_at: String(row.updated_at ?? row.created_at ?? getLocalTimestamp()),
  };
}

function isValidEntry(entry: GoalEntryRecord) {
  return Boolean(entry.goal_id && /^\d{4}-\d{2}-\d{2}$/.test(entry.date));
}

async function readStorage(): Promise<StorageShape> {
  const raw = await appStorage.getItem(storageKey());
  if (!raw && activeScope === 'local') {
    const migrated = await readLegacyWebStorage();
    if (migrated) {
      await writeStorage(migrated);
      return migrated;
    }
  }

  let stored: Partial<StorageShape> = createEmptyStorage();
  if (raw) {
    try {
      stored = JSON.parse(raw) as Partial<StorageShape>;
    } catch {
      stored = createEmptyStorage();
    }
  }

  return {
    version: STORAGE_VERSION,
    goals: Array.isArray(stored.goals) ? stored.goals.map(normalizeGoal) : [],
    entries: Array.isArray(stored.entries) ? stored.entries.map(normalizeEntry).filter(isValidEntry) : [],
    pending: Array.isArray(stored.pending) ? stored.pending : [],
    lastSyncedAt: stored.lastSyncedAt ?? null,
  };
}

async function readLegacyWebStorage(): Promise<StorageShape | null> {
  const legacy = await readJson<{
    goals?: Array<Partial<GoalRecord>>;
    entries?: Array<Partial<GoalEntryRecord>>;
  } | null>(LEGACY_WEB_KEY, null);

  if (!legacy || (!legacy.goals?.length && !legacy.entries?.length)) return null;

  return {
    version: STORAGE_VERSION,
    goals: (legacy.goals ?? []).map((goal) => normalizeGoal({ ...goal, user_id: null })),
    entries: (legacy.entries ?? [])
      .map((entry) => normalizeEntry({ ...entry, user_id: null }))
      .filter(isValidEntry),
    pending: [],
    lastSyncedAt: null,
  };
}

async function writeStorage(storage: StorageShape) {
  await writeJson(storageKey(), {
    ...storage,
    version: STORAGE_VERSION,
  });
}

function isGoalVisibleOn(goal: GoalRecord, date: string) {
  const createdDate = goal.created_at.slice(0, 10);
  const archivedDate = goal.archived_at?.slice(0, 10) ?? null;
  const deletedDate = goal.deleted_at?.slice(0, 10) ?? null;
  return createdDate <= date && (!archivedDate || archivedDate > date) && !deletedDate;
}

async function enqueueMutation(mutation: Omit<PendingMutation, 'id' | 'created_at'>) {
  if (!activeUserId) return;

  const storage = await readStorage();
  const pending: PendingMutation = {
    ...mutation,
    id: createId(),
    created_at: getLocalTimestamp(),
  } as PendingMutation;

  await writeStorage({
    ...storage,
    pending: [...storage.pending, pending],
  });
}

async function upsertGoalRemote(goal: GoalRecord) {
  if (!cloudAvailable() || !supabase || !activeUserId) return;

  const { error } = await supabase.from('goals').upsert({
    id: goal.id,
    user_id: activeUserId,
    title: goal.title,
    category: goal.category,
    target_count: goal.target_count,
    icon: goal.icon,
    color: goal.color,
    sort_order: goal.sort_order,
    created_at: goal.created_at,
    updated_at: goal.updated_at,
    archived_at: goal.archived_at,
  });

  if (error) throw error;
}

async function archiveGoalRemote(goalId: string, archivedAt: string) {
  if (!cloudAvailable() || !supabase) return;

  const { error } = await supabase
    .from('goals')
    .update({ archived_at: archivedAt, updated_at: archivedAt })
    .eq('id', goalId);

  if (error) throw error;
}

async function upsertEntryRemote(entry: GoalEntryRecord) {
  if (!cloudAvailable() || !supabase || !activeUserId) return;

  const { error } = await supabase
    .from(REMOTE_COMPLETIONS_TABLE)
    .upsert(
      {
        id: entry.id,
        user_id: activeUserId,
        goal_id: entry.goal_id,
        date: entry.date,
        completed: entry.completed,
        current_count: entry.current_count,
        completed_at: entry.completed_at,
        created_at: entry.created_at,
        updated_at: entry.updated_at,
      },
      { onConflict: 'goal_id,date' }
    );

  if (error) throw error;
}

async function fetchRemoteSnapshot() {
  if (!cloudAvailable() || !supabase) return null;

  const [goalsResponse, entriesResponse] = await Promise.all([
    supabase
      .from('goals')
      .select('id,user_id,title,category,target_count,icon,color,sort_order,created_at,updated_at,archived_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from(REMOTE_COMPLETIONS_TABLE)
      .select('id,user_id,goal_id,date,completed,current_count,completed_at,created_at,updated_at')
      .order('date', { ascending: true }),
  ]);

  if (goalsResponse.error) throw goalsResponse.error;
  if (entriesResponse.error) throw entriesResponse.error;

  return {
    goals: (goalsResponse.data ?? []).map(normalizeGoal),
    entries: (entriesResponse.data ?? []).map(normalizeEntry),
  };
}

async function flushPendingMutations() {
  if (!cloudAvailable()) return;

  const storage = await readStorage();
  const remaining: PendingMutation[] = [];

  for (const mutation of storage.pending) {
    try {
      if (mutation.type === 'upsert_goal') await upsertGoalRemote(normalizeGoal(mutation.payload));
      if (mutation.type === 'archive_goal') {
        await archiveGoalRemote(mutation.payload.id, mutation.payload.archived_at);
      }
      if (mutation.type === 'upsert_completion') {
        await upsertEntryRemote(normalizeEntry(mutation.payload));
      }
    } catch {
      remaining.push(mutation);
    }
  }

  await writeStorage({
    ...storage,
    pending: remaining,
  });
}

export function setRepositoryUser(userId: string | null) {
  activeUserId = userId;
  activeScope = userId ? `user:${userId}` : 'local';
}

export async function initDB() {
  await writeStorage(await readStorage());
}

export async function syncCloudData() {
  if (!cloudAvailable()) {
    return getRepositoryStatus();
  }

  await flushPendingMutations();
  const remote = await fetchRemoteSnapshot();
  if (!remote) return getRepositoryStatus();

  const storage = await readStorage();
  await writeStorage({
    ...storage,
    goals: remote.goals,
    entries: remote.entries,
    lastSyncedAt: getLocalTimestamp(),
  });

  return getRepositoryStatus();
}

export async function getRepositoryStatus(): Promise<RepositoryStatus> {
  const storage = await readStorage();
  return {
    scope: activeScope,
    userId: activeUserId,
    cloudEnabled: cloudAvailable(),
    pendingCount: storage.pending.length,
    lastSyncedAt: storage.lastSyncedAt,
  };
}

export async function getGoalsForDate(date: string): Promise<GoalWithEntry[]> {
  const storage = await readStorage();
  return storage.goals
    .filter((goal) => isGoalVisibleOn(goal, date))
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
  const storage = await readStorage();
  return storage.goals
    .filter((goal) => !goal.deleted_at)
    .filter((goal) => includeArchived || !goal.archived_at)
    .sort((a, b) => a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at));
}

export async function getEntriesBetween(startDate: string, endDate: string): Promise<GoalEntryRecord[]> {
  const storage = await readStorage();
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
  const storage = await readStorage();
  const now = getLocalTimestamp();
  const goal = normalizeGoal({
    id: createId(),
    user_id: activeUserId,
    title: input.title.trim(),
    category: input.category?.trim() ?? '',
    target_count: 1,
    icon: input.icon ?? DEFAULT_ICON,
    color: input.color ?? DEFAULT_COLOR,
    sort_order: storage.goals.length,
    created_at: now,
    updated_at: now,
    archived_at: null,
  });

  await writeStorage({
    ...storage,
    goals: [...storage.goals, goal],
  });

  try {
    await upsertGoalRemote(goal);
  } catch {
    await enqueueMutation({ type: 'upsert_goal', payload: goal });
  }
}

export async function updateGoal(
  goalId: string,
  input: { title: string; category?: string; icon?: string; color?: string }
) {
  const storage = await readStorage();
  const now = getLocalTimestamp();
  const existing = storage.goals.find((goal) => goal.id === goalId);
  if (!existing) return;

  const updated = normalizeGoal({
    ...existing,
    title: input.title.trim(),
    category: input.category?.trim() ?? '',
    icon: input.icon ?? DEFAULT_ICON,
    color: input.color ?? DEFAULT_COLOR,
    updated_at: now,
  });

  await writeStorage({
    ...storage,
    goals: storage.goals.map((goal) => (goal.id === goalId ? updated : goal)),
  });

  try {
    await upsertGoalRemote(updated);
  } catch {
    await enqueueMutation({ type: 'upsert_goal', payload: updated });
  }
}

export async function archiveGoal(goalId: string) {
  const storage = await readStorage();
  const now = getLocalTimestamp();
  const existing = storage.goals.find((goal) => goal.id === goalId);
  if (!existing) return;

  await writeStorage({
    ...storage,
    goals: storage.goals.map((goal) =>
      goal.id === goalId ? { ...goal, archived_at: now, updated_at: now } : goal
    ),
  });

  try {
    await archiveGoalRemote(goalId, now);
  } catch {
    await enqueueMutation({ type: 'archive_goal', payload: { id: goalId, archived_at: now } });
  }
}

export async function setGoalCompleted(goalId: string, date: string, completed: boolean) {
  const storage = await readStorage();
  const now = getLocalTimestamp();
  const existing = storage.entries.find((entry) => entry.goal_id === goalId && entry.date === date);
  const entry = normalizeEntry({
    ...(existing ?? {}),
    id: existing?.id ?? createId(),
    user_id: activeUserId,
    goal_id: goalId,
    date,
    completed,
    current_count: completed ? 1 : 0,
    completed_at: completed ? now : null,
    created_at: existing?.created_at ?? now,
    updated_at: now,
  });

  await writeStorage({
    ...storage,
    entries: existing
      ? storage.entries.map((item) => (item.id === existing.id ? entry : item))
      : [...storage.entries, entry],
  });

  try {
    await upsertEntryRemote(entry);
  } catch {
    await enqueueMutation({ type: 'upsert_completion', payload: entry });
  }
}

export async function clearAllLocalData() {
  await writeStorage(createEmptyStorage());
}

export function isActiveOn(goal: GoalRecord, date = toDateKey()) {
  return isGoalVisibleOn(goal, date);
}
