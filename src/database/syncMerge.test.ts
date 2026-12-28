import { describe, expect, it } from 'vitest';
import { applyPending, isOutdated, queueMutation, visibleState } from './syncMerge';
import type { GoalEntryRecord, GoalRecord, PendingMutation } from './types';

const goal = (id: string, extra: Partial<GoalRecord> = {}): GoalRecord => ({
  id, title: id, category: '', target_count: 1, icon: 'target', color: '#22c879', sort_order: 0,
  created_at: '2026-12-01T08:00:00', updated_at: '2026-12-01T08:00:00', archived_at: null, ...extra,
});
const entry = (goalId: string, completed: boolean, id = 'e'): GoalEntryRecord => ({
  id, goal_id: goalId, date: '2026-12-27', completed, current_count: completed ? 1 : 0, completed_at: null,
  created_at: '2026-12-27T08:00:00', updated_at: '2026-12-27T08:00:00',
});
const check = (id: string, goalId: string, completed: boolean): PendingMutation => ({
  id, type: 'upsert_completion', payload: entry(goalId, completed, id), created_at: '2026-12-27T08:00:00Z',
});
const edit = (id: string, payload: GoalRecord): PendingMutation => ({
  id, type: 'upsert_goal', payload, created_at: '2026-12-27T08:00:00Z',
});

describe('Abgleich', () => {
  it('behält nur die letzte Änderung am selben Tag und die Reihenfolge', () => {
    let pending = queueMutation([], edit('1', goal('a')));
    pending = queueMutation(pending, check('2', 'a', true));
    pending = queueMutation(pending, edit('3', goal('a', { title: 'neu' })));
    pending = queueMutation(pending, check('4', 'a', false));
    expect(pending.map((mutation) => mutation.id)).toEqual(['3', '4']);
  });

  it('nimmt fremde Änderungen an und verliert eigene ungesendete nicht', () => {
    const merged = applyPending(
      { goals: [goal('a'), goal('fremd')], entries: [entry('a', false)] },
      [edit('1', goal('eigen')), check('2', 'a', true)]
    );
    expect(merged.goals.map((item) => item.id)).toEqual(['a', 'fremd', 'eigen']);
    expect(merged.entries).toHaveLength(1);
    expect(merged.entries[0].completed).toBe(true);
  });

  it('holt ein gelöschtes Ziel durch eine alte Bearbeitung nicht zurück', () => {
    const merged = applyPending(
      { goals: [goal('a', { archived_at: '2026-12-26T08:00:00' })], entries: [] },
      [edit('1', goal('a', { title: 'neu' }))]
    );
    expect(merged.goals[0].archived_at).toBe('2026-12-26T08:00:00');
  });

  it('verwirft nur alte Offline-Änderungen, wenn der Server Neueres hat', () => {
    const now = Date.parse('2026-12-27T12:00:00Z');
    expect(isOutdated('2026-12-27T10:00:00Z', '2026-12-27T11:00:00Z', now)).toBe(true);
    expect(isOutdated('2026-12-27T10:00:00Z', '2026-12-27T09:00:00Z', now)).toBe(false);
    expect(isOutdated('2026-12-27T11:59:58Z', '2026-12-27T12:00:01Z', now)).toBe(false);
    expect(isOutdated('2026-12-27T10:00:00Z', null, now)).toBe(false);
  });

  it('holt ein eben gelöschtes Ziel mit „Rückgängig“ zurück', () => {
    const archive = (id: string, archived_at: string | null): PendingMutation => ({
      id, type: 'archive_goal', payload: { id: 'a', archived_at }, created_at: '2026-12-27T08:00:00Z',
    });
    const pending = queueMutation(queueMutation([], archive('1', '2026-12-27T08:00:00')), archive('2', null));
    expect(pending).toHaveLength(1);
    const merged = applyPending({ goals: [goal('a', { archived_at: '2026-12-27T08:00:00' })], entries: [] }, pending);
    expect(merged.goals[0].archived_at).toBeNull();
  });

  it('bemerkt Teilschritte von einem anderen Gerät', () => {
    const goals = [goal('a', { target_count: 3 })];
    const part = { ...entry('a', false), current_count: 1 };
    expect(visibleState({ goals, entries: [part] })).not.toBe(visibleState({ goals, entries: [] }));
  });

  it('meldet nur sichtbare Unterschiede', () => {
    const before = visibleState({ goals: [goal('a')], entries: [] });
    expect(visibleState({ goals: [goal('a', { updated_at: 'x' })], entries: [entry('a', false)] })).toBe(before);
    expect(visibleState({ goals: [goal('a')], entries: [entry('a', true)] })).not.toBe(before);
  });
});
