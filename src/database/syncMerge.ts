import type { GoalEntryRecord, GoalRecord, PendingMutation } from './types';

export interface SyncData {
  goals: GoalRecord[];
  entries: GoalEntryRecord[];
}

function mutationTarget(mutation: PendingMutation) {
  if (mutation.type === 'upsert_completion') {
    return `${mutation.type}:${mutation.payload.goal_id}:${mutation.payload.date}`;
  }
  return `${mutation.type}:${mutation.payload.id}`;
}

/** Hängt eine Änderung an. Eine ältere Änderung am selben Ziel oder Tag wird an ihrem Platz ersetzt. */
export function queueMutation(pending: PendingMutation[], next: PendingMutation) {
  const target = mutationTarget(next);
  const index = pending.findIndex((mutation) => mutationTarget(mutation) === target);
  if (index < 0) return [...pending, next];
  return pending.map((mutation, position) => (position === index ? next : mutation));
}

/** Legt noch nicht gesendete Änderungen über den Stand vom Server, damit sie nicht verschwinden. */
export function applyPending(data: SyncData, pending: PendingMutation[]): SyncData {
  const goals = new Map(data.goals.map((goal) => [goal.id, goal]));
  const entries = new Map(data.entries.map((entry) => [`${entry.goal_id}:${entry.date}`, entry]));

  pending.forEach((mutation) => {
    if (mutation.type === 'upsert_goal') {
      const archivedAt = goals.get(mutation.payload.id)?.archived_at ?? mutation.payload.archived_at;
      goals.set(mutation.payload.id, { ...mutation.payload, archived_at: archivedAt });
    } else if (mutation.type === 'archive_goal') {
      const goal = goals.get(mutation.payload.id);
      if (goal) goals.set(goal.id, { ...goal, archived_at: mutation.payload.archived_at });
    } else {
      entries.set(`${mutation.payload.goal_id}:${mutation.payload.date}`, mutation.payload);
    }
  });

  return { goals: [...goals.values()], entries: [...entries.values()] };
}

const FRESH_CHANGE_MS = 60_000;

/**
 * Wurde die Änderung offline gemacht und inzwischen auf einem anderen Gerät etwas Neueres gespeichert?
 * Frische Änderungen gelten immer, damit kleine Uhrabweichungen nichts verwerfen.
 */
export function isOutdated(changedAt: string, remoteUpdatedAt: string | null | undefined, now = Date.now()) {
  if (!remoteUpdatedAt) return false;
  const changed = Date.parse(changedAt);
  return now - changed > FRESH_CHANGE_MS && Date.parse(remoteUpdatedAt) > changed;
}

/** Alles, was man in der App sehen kann. Ändert sich das, muss die Anzeige neu geladen werden. */
export function visibleState({ goals, entries }: SyncData) {
  return JSON.stringify([
    goals
      .map((goal) => [
        goal.id,
        goal.title,
        goal.category,
        goal.icon,
        goal.color,
        goal.sort_order,
        goal.target_count,
        goal.created_at.slice(0, 10),
        goal.archived_at?.slice(0, 10) ?? '',
      ].join('\u0001'))
      .sort(),
    entries
      .filter((entry) => entry.completed || entry.current_count > 0)
      .map((entry) => `${entry.goal_id}:${entry.date}:${entry.completed ? 'x' : ''}${entry.current_count}`)
      .sort(),
  ]);
}
