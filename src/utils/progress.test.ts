import { describe, expect, it } from 'vitest';
import { calculateConsistency, calculateGoalProgress, stepGoal } from './progress';

describe('progress utilities', () => {
  it('zählt Mehrfach-Ziele hoch und wieder zurück', () => {
    const goal = (current_count: number, target_count: number, completed = false) => ({ current_count, target_count, completed });
    expect(stepGoal(goal(0, 1))).toEqual({ count: 1, completed: true });
    expect(stepGoal(goal(1, 1, true))).toEqual({ count: 0, completed: false });
    expect(stepGoal(goal(1, 3))).toEqual({ count: 2, completed: false });
    expect(stepGoal(goal(2, 3))).toEqual({ count: 3, completed: true });
    expect(stepGoal(goal(3, 3, true))).toEqual({ count: 2, completed: false });
    expect(stepGoal(goal(0, 3), -1)).toEqual({ count: 0, completed: false });
  });

  it('calculates the core FocusLoop ring percentage', () => {
    expect(calculateGoalProgress(1, 10)).toBe(10);
    expect(calculateGoalProgress(5, 10)).toBe(50);
    expect(calculateGoalProgress(10, 10)).toBe(100);
  });

  it('guards empty and invalid goal sets', () => {
    expect(calculateGoalProgress(0, 0)).toBe(0);
    expect(calculateGoalProgress(2, 0)).toBe(0);
    expect(calculateGoalProgress(Number.NaN, 4)).toBe(0);
  });

  it('calculates consistency from perfect days only', () => {
    expect(calculateConsistency(3, 6)).toBe(50);
    expect(calculateConsistency(7, 7)).toBe(100);
    expect(calculateConsistency(1, 0)).toBe(0);
  });
});
