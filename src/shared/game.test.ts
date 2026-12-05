import { describe, expect, it } from 'vitest';
import {
  createPuzzle,
  formatShare,
  isCompletePath,
  scorePath,
  toCellIndex,
} from './game';

const simplePath = () => {
  const path = [];
  for (let col = 0; col < 5; col += 1) path.push({ col, row: 5 });
  for (let row = 4; row >= 0; row -= 1) path.push({ col: 4, row });
  return path;
};

describe('Signal Garden rules', () => {
  it('generates deterministic puzzles for a day', () => {
    const first = createPuzzle('2026-12-05');
    const second = createPuzzle('2026-12-05');
    expect(first).toEqual(second);
    expect(first.energy).toHaveLength(30);
    expect(first.dew).toHaveLength(3);
  });

  it('changes the board across days', () => {
    const first = createPuzzle('2026-12-05');
    const second = createPuzzle('2026-12-06');
    expect(first.energy).not.toEqual(second.energy);
  });

  it('accepts and scores a complete east-north route', () => {
    const puzzle = createPuzzle('2026-12-05');
    const path = simplePath();
    expect(isCompletePath(path)).toBe(true);
    const result = scorePath(puzzle, path);
    expect(result.score).toBeGreaterThan(0);
    expect(result.steps).toHaveLength(9);
  });

  it('rejects a route with missing steps', () => {
    const puzzle = createPuzzle('2026-12-05');
    expect(() =>
      scorePath(puzzle, [{ col: 0, row: 5 }])
    ).toThrow(/9 legal steps/);
  });

  it('produces share text with the score and route', () => {
    const puzzle = createPuzzle('2026-12-05');
    const result = scorePath(puzzle, simplePath());
    const share = formatShare(puzzle, result, 'kylosonic');
    expect(share).toMatch(/Signal Garden/);
    expect(share).toMatch(/@kylosonic/);
    expect(toCellIndex({ col: 4, row: 0 })).toBe(4);
  });
});
