import { clampPercent } from './dates';

export function calculateGoalProgress(completed: number, total: number) {
  if (!Number.isFinite(completed) || !Number.isFinite(total) || total <= 0) return 0;
  return clampPercent((Math.max(0, completed) / total) * 100);
}

export function calculateConsistency(perfectDays: number, elapsedDaysWithGoals: number) {
  if (elapsedDaysWithGoals <= 0) return 0;
  return clampPercent((perfectDays / elapsedDaysWithGoals) * 100);
}
