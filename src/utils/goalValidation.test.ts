import { describe, expect, it } from 'vitest';
import { GOAL_TITLE_MAX_LENGTH, normalizeGoalInput } from './goalValidation';

describe('normalizeGoalInput', () => {
  it('rejects empty titles', () => {
    expect(normalizeGoalInput({ title: '   ' })).toBeNull();
  });

  it('trims title and category whitespace', () => {
    expect(
      normalizeGoalInput({
        title: '  30   Minuten Lernen  ',
        category: '  Lernen  ',
        color: '#38855a',
      })
    ).toMatchObject({
      title: '30 Minuten Lernen',
      category: 'Lernen',
      color: '#38855a',
    });
  });

  it('caps very long titles and drops invalid colors', () => {
    const normalized = normalizeGoalInput({
      title: 'x'.repeat(GOAL_TITLE_MAX_LENGTH + 20),
      color: 'not-a-color',
    });

    expect(normalized?.title).toHaveLength(GOAL_TITLE_MAX_LENGTH);
    expect(normalized?.color).toBeUndefined();
  });
});
