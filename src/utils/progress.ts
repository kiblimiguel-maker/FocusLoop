import { clampPercent } from './dates';

export function calculateGoalProgress(completed: number, total: number) {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return clampPercent((Math.max(0, completed) / total) * 100);
}

/** Antippen zählt eins weiter. Ist das Ziel geschafft, nimmt Antippen den letzten Schritt zurück. */
export function stepGoal(goal: { completed: boolean; current_count: number; target_count: number }, step?: 1 | -1) {
  const target = Math.max(1, goal.target_count);
  const current = goal.completed ? target : Math.min(goal.current_count, target - 1);
  const count = Math.min(target, Math.max(0, current + (step ?? (goal.completed ? -1 : 1))));
  return { count, completed: count >= target };
}

export function calculateConsistency(perfectDays: number, elapsedDaysWithGoals: number) {
  if (elapsedDaysWithGoals <= 0) return 0;
  return clampPercent((perfectDays / elapsedDaysWithGoals) * 100);
}
