import { describe, expect, it } from 'vitest';
import { calculateConsistency, calculateGoalProgress } from './progress';

describe('progress utilities', () => {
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
