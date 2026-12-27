import { describe, expect, it } from 'vitest';
import {
  addDays,
  clampPercent,
  getMonthDates,
  getWeekDates,
  getYearDates,
  parseDateKey,
  toDateKey,
} from './dates';

describe('date utilities', () => {
  it('creates stable local date keys without timezone drift', () => {
    expect(toDateKey(new Date(2026, 4, 23))).toBe('2026-05-23');
    expect(parseDateKey('2026-05-23').getFullYear()).toBe(2026);
  });

  it('builds Monday-first week ranges', () => {
    expect(getWeekDates('2026-05-23')).toEqual([
      '2026-05-18',
      '2026-05-19',
      '2026-05-20',
      '2026-05-21',
      '2026-05-22',
      '2026-05-23',
      '2026-05-24',
    ]);
  });

  it('handles month and leap-year ranges', () => {
    expect(getMonthDates(2024, 1)).toHaveLength(29);
    expect(getYearDates(2024)).toHaveLength(366);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('clamps progress percentages for rings and charts', () => {
    expect(clampPercent(-12)).toBe(0);
    expect(clampPercent(52.4)).toBe(52);
    expect(clampPercent(1000)).toBe(100);
    expect(clampPercent(Number.NaN)).toBe(0);
  });
});
