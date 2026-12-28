import { describe, expect, it } from 'vitest';
import { applyOrder, dropIndex, moveItem } from './order';

const goal = (id: string, sort_order: number) => ({ id, sort_order, created_at: `2026-12-0${sort_order + 1}` });

describe('Reihenfolge', () => {
  it('lässt gelöschte Ziele dazwischen an ihrer Stelle', () => {
    const places = applyOrder([goal('a', 0), goal('weg', 1), goal('b', 2), goal('c', 3)], ['c', 'a', 'b']);
    expect(Object.fromEntries(places)).toEqual({ c: 0, weg: 1, a: 2, b: 3 });
  });

  it('vergibt auch bei doppelten Plätzen eindeutige', () => {
    const places = applyOrder([goal('a', 0), { ...goal('b', 0), created_at: '2026-12-02' }], ['b', 'a']);
    expect(Object.fromEntries(places)).toEqual({ b: 0, a: 1 });
  });

  it('findet die Stelle beim Ziehen ab der halben Nachbarkarte', () => {
    const heights = [70, 70, 100];
    expect(dropIndex(heights, 12, 0, 40)).toBe(0);
    expect(dropIndex(heights, 12, 0, 42)).toBe(1);
    expect(dropIndex(heights, 12, 0, 500)).toBe(2);
    expect(dropIndex(heights, 12, 2, -42)).toBe(1);
    expect(dropIndex(heights, 12, 2, -500)).toBe(0);
  });

  it('verschiebt ein Element', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  });
});
