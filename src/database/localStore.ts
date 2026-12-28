import * as Crypto from 'expo-crypto';
import { getLocalTimestamp, toDateKey } from '../utils/dates';
import { isSupabaseConfigured } from '../lib/env';
import { supabase } from '../lib/supabase';
import { appStorage, readJson, writeJson } from '../lib/storage';
import { applyOrder } from '../utils/order';
import { applyPending, isOutdated, queueMutation, visibleState } from './syncMerge';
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
/** Was dieses Fenster zuletzt kannte, damit auch Änderungen aus einem zweiten Tab auffallen. */
let knownState = '';
let lastCheckedAt: string | null = null;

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

let storageQueue: Promise<unknown> = Promise.resolve();

/** Lesen und Schreiben gehören zusammen, sonst überschreiben sich Abgleich und Antippen gegenseitig. */
function withStorageLock<T>(task: () => Promise<T>): Promise<T> {
  const run = () => {
    const locks = (globalThis.navigator as any)?.locks;
    return locks?.request ? (locks.request(STORAGE_PREFIX, task) as Promise<T>) : task();
  };
  const result = storageQueue.then(run, run);
  storageQueue = result.catch(() => undefined);
  return result;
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

type NewMutation = PendingMutation extends infer M
  ? M extends PendingMutation
    ? Omit<M, 'id' | 'created_at'>
    : never
  : never;

/** Speichert die Änderung und merkt sie im selben Schritt zum Senden vor. */
async function saveChange(
  change: (storage: StorageShape) => { storage: StorageShape; mutations: NewMutation[] } | null
) {
  await withStorageLock(async () => {
    const result = change(await readStorage());
    if (!result) return;

    const storage = activeUserId
      ? {
          ...result.storage,
          pending: result.mutations.reduce(
            (pending, mutation) =>
              queueMutation(pending, {
                ...mutation,
                id: createId(),
                created_at: new Date().toISOString(),
              } as PendingMutation),
            result.storage.pending
          ),
        }
      : result.storage;
    await writeStorage(storage);
    knownState = visibleState(storage);
  });
}

const REQUEST_TIMEOUT_MS = 15_000;
const PAGE_SIZE = 1000;

/** Nach dem Aufwachen bleiben Anfragen auf dem iPhone manchmal hängen. */
function requestTimeout() {
  const controller = new AbortController();
  setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  return controller.signal;
}

async function assertSession(userId: string) {
  const session = await Promise.race([
    supabase!.auth.getSession(),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Zeitüberschreitung bei der Anmeldung.')), REQUEST_TIMEOUT_MS);
    }),
  ]);
  if (session.data.session?.user.id !== userId || activeUserId !== userId) {
    throw new Error('Die Anmeldung passt nicht zu diesen Daten.');
  }
}

async function fetchUpdatedAt(mutation: PendingMutation): Promise<string | null> {
  const query =
    mutation.type === 'upsert_completion'
      ? supabase!
          .from(REMOTE_COMPLETIONS_TABLE)
          .select('updated_at')
          .eq('goal_id', mutation.payload.goal_id)
          .eq('date', mutation.payload.date)
      : supabase!.from('goals').select('updated_at').eq('id', mutation.payload.id);
  const { data, error } = await query.limit(1).abortSignal(requestTimeout());
  if (error) throw error;
  return data?.[0]?.updated_at ?? null;
}

// updated_at setzt immer der Server: Die Uhren der Geräte gehen nicht gleich.
async function sendMutation(mutation: PendingMutation, userId: string) {
  if (mutation.type === 'archive_goal') {
    const { error } = await supabase!
      .from('goals')
      .update({ archived_at: mutation.payload.archived_at })
      .eq('id', mutation.payload.id)
      .abortSignal(requestTimeout());
    if (error) throw error;
    return;
  }

  const isOld = Date.now() - Date.parse(mutation.created_at) > 60_000;
  if (isOld && isOutdated(mutation.created_at, await fetchUpdatedAt(mutation))) return;

  if (mutation.type === 'upsert_goal') {
    const goal = normalizeGoal(mutation.payload);
    // Ohne archived_at: Eine Bearbeitung darf ein anderswo gelöschtes Ziel nicht zurückholen
    const { error } = await supabase!
      .from('goals')
      .upsert({
        id: goal.id,
        user_id: userId,
        title: goal.title,
        category: goal.category,
        target_count: goal.target_count,
        icon: goal.icon,
        color: goal.color,
        sort_order: goal.sort_order,
        created_at: goal.created_at,
      })
      .abortSignal(requestTimeout());
    if (error) throw error;
    return;
  }

  const entry = normalizeEntry(mutation.payload);
  const { error } = await supabase!
    .from(REMOTE_COMPLETIONS_TABLE)
    .upsert(
      {
        id: entry.id,
        user_id: userId,
        goal_id: entry.goal_id,
        date: entry.date,
        completed: entry.completed,
        current_count: entry.current_count,
        completed_at: entry.completed_at,
        created_at: entry.created_at,
      },
      { onConflict: 'goal_id,date' }
    )
    .abortSignal(requestTimeout());
  if (error) throw error;
}

/** Sendet vorgemerkte Änderungen. Erst wenn der Server bestätigt, verschwinden sie aus der Liste. */
async function flushPendingMutations(userId: string) {
  const { pending } = await withStorageLock(readStorage);
  let sent = 0;

  for (const mutation of pending) {
    try {
      await sendMutation(mutation, userId);
    } catch (error) {
      // Ohne Fehlercode kam keine Antwort vom Server: offline, später erneut versuchen
      if (!(error as { code?: string })?.code) throw error;
      console.warn('Change was rejected and stays queued', error);
      continue;
    }

    await withStorageLock(async () => {
      if (activeUserId !== userId) throw new Error('Das Konto wurde gewechselt.');
      const storage = await readStorage();
      await writeStorage({
        ...storage,
        pending: storage.pending.filter((item) => item.id !== mutation.id),
      });
    });
    sent += 1;
  }

  return sent;
}

/** Kleiner Fingerabdruck des Serverstands: Anzahl und jüngste Änderung je Tabelle. */
async function fetchFingerprint(userId: string) {
  const parts = await Promise.all(
    ['goals', REMOTE_COMPLETIONS_TABLE].map(async (table) => {
      const { data, count, error } = await supabase!
        .from(table)
        .select('updated_at', { count: 'exact' })
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .abortSignal(requestTimeout());
      if (error) throw error;
      return `${count}:${data?.[0]?.updated_at ?? ''}`;
    })
  );
  return `${userId}|${parts.join('|')}`;
}

/** Der Server liefert höchstens 1000 Zeilen auf einmal, deshalb seitenweise. */
async function fetchAllRows(table: string, columns: string, userId: string) {
  const rows: any[] = [];
  for (;;) {
    const { data, count, error } = await supabase!
      .from(table)
      .select(columns, { count: 'exact' })
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .range(rows.length, rows.length + PAGE_SIZE - 1)
      .abortSignal(requestTimeout());
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= (count ?? 0)) return rows;
  }
}

export function setRepositoryUser(userId: string | null) {
  if (activeUserId !== userId) lastCheckedAt = null;
  activeUserId = userId;
  activeScope = userId ? `user:${userId}` : 'local';
}

export async function initDB() {
  await withStorageLock(async () => {
    const storage = await readStorage();
    await writeStorage(storage);
    knownState = visibleState(storage);
  });
}

let lastFingerprint = '';

/** Gleicht einmal ab und meldet, ob sich etwas Sichtbares geändert hat. */
async function runSync(onlyIfChanged: boolean) {
  const userId = activeUserId;
  if (!cloudAvailable() || !userId) return false;

  await assertSession(userId);
  const sent = await flushPendingMutations(userId);
  const fingerprint = await fetchFingerprint(userId);

  if (onlyIfChanged && !sent && fingerprint === lastFingerprint) {
    lastCheckedAt = getLocalTimestamp();
    return false;
  }

  const [goals, entries] = await Promise.all([
    fetchAllRows(
      'goals',
      'id,user_id,title,category,target_count,icon,color,sort_order,created_at,updated_at,archived_at',
      userId
    ),
    fetchAllRows(
      REMOTE_COMPLETIONS_TABLE,
      'id,user_id,goal_id,date,completed,current_count,completed_at,created_at,updated_at',
      userId
    ),
  ]);
  // Wurde währenddessen abgemeldet, wäre die Antwort leer und würde den Zwischenspeicher löschen
  await assertSession(userId);

  return withStorageLock(async () => {
    if (activeUserId !== userId) return false;
    const storage = await readStorage();
    const merged = applyPending(
      { goals: goals.map(normalizeGoal), entries: entries.map(normalizeEntry) },
      storage.pending
    );
    lastCheckedAt = getLocalTimestamp();
    await writeStorage({ ...storage, ...merged, lastSyncedAt: lastCheckedAt });
    lastFingerprint = fingerprint;

    const nextState = visibleState(merged);
    const changed = nextState !== knownState;
    knownState = nextState;
    return changed;
  });
}

let activeSync: Promise<boolean> | null = null;
let syncAgain = false;

/** Es läuft immer nur ein Abgleich. Kommt währenddessen etwas dazu, folgt direkt noch einer. */
export function syncCloudData({ onlyIfChanged = false } = {}): Promise<boolean> {
  if (activeSync) {
    if (!onlyIfChanged) syncAgain = true;
    return activeSync;
  }

  const run = async () => {
    let changed = false;
    let quick = onlyIfChanged;
    for (;;) {
      syncAgain = false;
      try {
        changed = (await runSync(quick)) || changed;
      } catch (error) {
        if (!syncAgain) throw error;
      }
      if (!syncAgain) return changed;
      quick = false;
    }
  };
  activeSync = run().finally(() => {
    activeSync = null;
  });
  return activeSync;
}

export async function getRepositoryStatus(): Promise<RepositoryStatus> {
  const storage = await readStorage();
  return {
    scope: activeScope,
    userId: activeUserId,
    cloudEnabled: cloudAvailable(),
    pendingCount: storage.pending.length,
    lastSyncedAt: lastCheckedAt ?? storage.lastSyncedAt,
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
  target_count?: number;
}) {
  await saveChange((storage) => {
    const now = getLocalTimestamp();
    const goal = normalizeGoal({
      id: createId(),
      user_id: activeUserId,
      title: input.title.trim(),
      category: input.category?.trim() ?? '',
      target_count: input.target_count ?? 1,
      icon: input.icon ?? DEFAULT_ICON,
      color: input.color ?? DEFAULT_COLOR,
      sort_order: storage.goals.length,
      created_at: now,
      updated_at: now,
      archived_at: null,
    });

    return {
      storage: { ...storage, goals: [...storage.goals, goal] },
      mutations: [{ type: 'upsert_goal', payload: goal }],
    };
  });
}

export async function updateGoal(
  goalId: string,
  input: { title: string; category?: string; icon?: string; color?: string; target_count?: number }
) {
  await saveChange((storage) => {
    const existing = storage.goals.find((goal) => goal.id === goalId);
    if (!existing) return null;

    const updated = normalizeGoal({
      ...existing,
      title: input.title.trim(),
      category: input.category?.trim() ?? '',
      icon: input.icon ?? DEFAULT_ICON,
      color: input.color ?? DEFAULT_COLOR,
      target_count: input.target_count ?? existing.target_count,
      updated_at: getLocalTimestamp(),
    });

    return {
      storage: {
        ...storage,
        goals: storage.goals.map((goal) => (goal.id === goalId ? updated : goal)),
      },
      mutations: [{ type: 'upsert_goal', payload: updated }],
    };
  });
}

/** Mit `archived = false` kommt ein eben gelöschtes Ziel samt Verlauf zurück. */
export async function archiveGoal(goalId: string, archived = true) {
  await saveChange((storage) => {
    if (!storage.goals.some((goal) => goal.id === goalId)) return null;
    const now = getLocalTimestamp();
    const archivedAt = archived ? now : null;

    return {
      storage: {
        ...storage,
        goals: storage.goals.map((goal) =>
          goal.id === goalId ? { ...goal, archived_at: archivedAt, updated_at: now } : goal
        ),
      },
      mutations: [{ type: 'archive_goal', payload: { id: goalId, archived_at: archivedAt } }],
    };
  });
}

/** Speichert die Reihenfolge. Gesendet werden nur Ziele, deren Platz sich geändert hat. */
export async function reorderGoals(orderedIds: string[]) {
  await saveChange((storage) => {
    const now = getLocalTimestamp();
    const places = applyOrder(storage.goals, orderedIds);
    const moved = storage.goals
      .filter((goal) => places.get(goal.id) !== goal.sort_order)
      .map((goal) => ({ ...goal, sort_order: places.get(goal.id)!, updated_at: now }));
    if (!moved.length) return null;
    const byId = new Map(moved.map((goal) => [goal.id, goal]));

    return {
      storage: { ...storage, goals: storage.goals.map((goal) => byId.get(goal.id) ?? goal) },
      mutations: moved.map((payload) => ({ type: 'upsert_goal' as const, payload })),
    };
  });
}

export async function setGoalProgress(goalId: string, date: string, count: number, completed: boolean) {
  await saveChange((storage) => {
    const now = getLocalTimestamp();
    const existing = storage.entries.find((entry) => entry.goal_id === goalId && entry.date === date);
    const entry = normalizeEntry({
      ...(existing ?? {}),
      id: existing?.id ?? createId(),
      user_id: activeUserId,
      goal_id: goalId,
      date,
      completed,
      current_count: count,
      completed_at: completed ? now : null,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    });

    return {
      storage: {
        ...storage,
        entries: existing
          ? storage.entries.map((item) => (item.id === existing.id ? entry : item))
          : [...storage.entries, entry],
      },
      mutations: [{ type: 'upsert_completion', payload: entry }],
    };
  });
}

export async function clearAllLocalData() {
  await withStorageLock(() => writeStorage(createEmptyStorage()));
}

export function isActiveOn(goal: GoalRecord, date = toDateKey()) {
  return isGoalVisibleOn(goal, date);
}
