import { describe, expect, it } from 'vitest';
import { loopPath } from './loopPath';

describe('loopPath', () => {
  it('bleibt in der Zeichenfläche und schließt den Umriss', () => {
    const path = loopPath(50, 39, 18);
    const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
    expect(path.endsWith('Z')).toBe(true);
    expect(numbers.every((value) => Number.isFinite(value) && value >= 0 && value <= 100)).toBe(true);
  });
});
