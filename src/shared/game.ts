export const GRID_COLUMNS = 5;
export const GRID_ROWS = 6;
export const DEW_BONUS = 8;

export type Point = { col: number; row: number };
export type Direction = 'east' | 'north';

export type SignalPuzzle = {
  dayKey: string;
  dayNumber: number;
  energy: number[];
  dew: number[];
  start: Point;
  goal: Point;
  optimalScore: number;
};

export type ScoreResult = {
  score: number;
  dewCollected: number;
  steps: Direction[];
};

const START: Point = { col: 0, row: GRID_ROWS - 1 };
const GOAL: Point = { col: GRID_COLUMNS - 1, row: 0 };

function hashString(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function nextRandom(state: { seed: number }): number {
  let value = state.seed;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  state.seed = value >>> 0;
  return state.seed;
}

export function toCellIndex(point: Point): number {
  return point.row * GRID_COLUMNS + point.col;
}

export function fromCellIndex(index: number): Point {
  return { col: index % GRID_COLUMNS, row: Math.floor(index / GRID_COLUMNS) };
}

export function samePoint(a: Point, b: Point): boolean {
  return a.col === b.col && a.row === b.row;
}

export function createPuzzle(dayKey: string): SignalPuzzle {
  const random = { seed: hashString(`signal-garden:${dayKey}`) || 1 };
  const energy = Array.from(
    { length: GRID_COLUMNS * GRID_ROWS },
    () => 1 + (nextRandom(random) % 9)
  );

  const protectedCells = new Set([toCellIndex(START), toCellIndex(GOAL)]);
  const dew = new Set<number>();
  while (dew.size < 3) {
    const cell = nextRandom(random) % energy.length;
    if (!protectedCells.has(cell)) dew.add(cell);
  }

  const dayNumber =
    Math.floor(
      (Date.parse(`${dayKey}T00:00:00.000Z`) - Date.parse('2026-12-01T00:00:00.000Z')) /
        86400000
    ) + 1;

  const draft: SignalPuzzle = {
    dayKey,
    dayNumber,
    energy,
    dew: [...dew].sort((a, b) => a - b),
    start: START,
    goal: GOAL,
    optimalScore: 0,
  };
  draft.optimalScore = optimizePuzzle(draft).score;
  return draft;
}

export function isLegalStep(path: Point[], next: Point): boolean {
  const current = path.at(-1);
  if (!current) return false;
  const alreadyVisited = path.some((point) => samePoint(point, next));
  const east = next.col === current.col + 1 && next.row === current.row;
  const north = next.col === current.col && next.row === current.row - 1;
  return !alreadyVisited && (east || north);
}

export function isCompletePath(path: Point[]): boolean {
  if (path.length !== GRID_COLUMNS + GRID_ROWS - 1) return false;
  if (!samePoint(path[0] ?? { col: -1, row: -1 }, START)) return false;
  if (!samePoint(path.at(-1) ?? { col: -1, row: -1 }, GOAL)) return false;
  return path.slice(1).every((point, index) => isLegalStep(path.slice(0, index + 1), point));
}

export function scorePath(puzzle: SignalPuzzle, path: Point[]): ScoreResult {
  if (!isCompletePath(path)) {
    throw new Error('The route must travel from the redbud to the beacon in 9 legal steps.');
  }

  const dew = new Set(puzzle.dew);
  let score = 0;
  let dewCollected = 0;
  for (const point of path) {
    const cell = toCellIndex(point);
    score += puzzle.energy[cell] ?? 0;
    if (dew.has(cell)) {
      score += DEW_BONUS;
      dewCollected += 1;
    }
  }

  const steps = path.slice(1).map<Direction>((point, index) => {
    const previous = path[index]!;
    return point.col === previous.col + 1 ? 'east' : 'north';
  });

  return { score, dewCollected, steps };
}

export function optimizePuzzle(puzzle: SignalPuzzle): ScoreResult {
  const dew = new Set(puzzle.dew);
  let best: ScoreResult = { score: -1, dewCollected: 0, steps: [] };

  function visit(point: Point, path: Point[], total: number, dewCount: number): void {
    const cell = toCellIndex(point);
    const nextTotal = total + (puzzle.energy[cell] ?? 0) + (dew.has(cell) ? DEW_BONUS : 0);
    const nextDewCount = dewCount + (dew.has(cell) ? 1 : 0);

    if (samePoint(point, GOAL)) {
      const result = scorePath(puzzle, path);
      if (result.score > best.score) best = result;
      return;
    }

    if (point.col + 1 < GRID_COLUMNS) {
      visit({ col: point.col + 1, row: point.row }, [...path, { col: point.col + 1, row: point.row }], nextTotal, nextDewCount);
    }
    if (point.row - 1 >= 0) {
      visit({ col: point.col, row: point.row - 1 }, [...path, { col: point.col, row: point.row - 1 }], nextTotal, nextDewCount);
    }
  }

  visit(START, [START], 0, 0);
  return best;
}

export function isPuzzle(value: unknown): value is SignalPuzzle {
  if (!value || typeof value !== 'object') return false;
  const puzzle = value as Partial<SignalPuzzle>;
  return (
    typeof puzzle.dayKey === 'string' &&
    typeof puzzle.dayNumber === 'number' &&
    Array.isArray(puzzle.energy) &&
    puzzle.energy.length === GRID_COLUMNS * GRID_ROWS &&
    puzzle.energy.every((entry) => typeof entry === 'number') &&
    Array.isArray(puzzle.dew) &&
    typeof puzzle.optimalScore === 'number'
  );
}

export function formatShare(puzzle: SignalPuzzle, result: ScoreResult, username: string): string {
  const arrowMap: Record<Direction, string> = { east: '→', north: '↑' };
  const route = result.steps.map((step) => arrowMap[step]).join('');
  const dew = result.dewCollected === 3 ? '✦✦✦' : result.dewCollected === 2 ? '✦✦·' : result.dewCollected === 1 ? '✦··' : '···';
  return `Signal Garden · Day ${puzzle.dayNumber}\n${result.score} points · ${dew}\n${route}\n@${username}`;
}
