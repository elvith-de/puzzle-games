import { getLogicalNextStep } from '../src/game/logical-solver';
import { getCellIndex, isSolved } from '../src/game/rules';
import type { CellSymbol, CellValue, Difficulty, GridFormat, Puzzle } from '../src/game/types';
import { findSolutions } from './complete-solver';
import { measureDifficulty } from './difficulty';
import type { DifficultyMetrics } from './difficulty';
import { createSeededRandom, shuffle } from './random';
import type { SeededRandom } from './random';

export interface GeneratedPuzzle {
  puzzle: Puzzle;
  solution: CellValue[];
  metrics: DifficultyMetrics;
}

export interface GeneratorOptions {
  maxAttempts?: number;
}

interface ColumnCounts {
  caterpillar: number;
  butterfly: number;
}

interface DigResult {
  cells: CellValue[];
  metrics: DifficultyMetrics;
}

type LinePattern = readonly CellSymbol[];

const linePatternCache = new Map<number, readonly LinePattern[]>();
const MAX_FULL_SOLUTION_NODES = 5000;

function getLinePatterns(length: number): readonly LinePattern[] {
  const cached = linePatternCache.get(length);
  if (cached) {
    return cached;
  }

  const patterns: LinePattern[] = [];
  for (let mask = 0; mask < 2 ** length; mask += 1) {
    const pattern: CellSymbol[] = [];
    let valid = true;

    for (let column = 0; column < length; column += 1) {
      const symbol: CellSymbol = (mask & (1 << column)) === 0 ? 'caterpillar' : 'butterfly';
      if (
        column >= 2 &&
        pattern[column - 1] === symbol &&
        pattern[column - 2] === symbol
      ) {
        valid = false;
        break;
      }
      pattern.push(symbol);
    }

    if (!valid) {
      continue;
    }
    const caterpillars = pattern.filter((symbol) => symbol === 'caterpillar').length;
    if (caterpillars === length / 2) {
      patterns.push(pattern);
    }
  }

  linePatternCache.set(length, patterns);
  return patterns;
}

function generateFullSolution(format: GridFormat, random: SeededRandom): CellValue[] | null {
  const working = Array<CellValue>(format.rows * format.columns).fill('empty');
  const counts: ColumnCounts[] = Array.from({ length: format.columns }, () => ({
    caterpillar: 0,
    butterfly: 0,
  }));
  const patterns = getLinePatterns(format.columns);
  const requiredPerColumn = format.rows / 2;
  let nodes = 0;
  let exhausted = false;

  const countsAllowCompletion = (nextRow: number): boolean => {
    const remaining = format.rows - nextRow;
    return counts.every(
      (column) =>
        column.caterpillar + remaining >= requiredPerColumn &&
        column.butterfly + remaining >= requiredPerColumn,
    );
  };

  const search = (row: number): boolean => {
    if (row === format.rows) {
      return isSolved(working, format);
    }
    if (exhausted) {
      return false;
    }

    const candidates = patterns.filter((pattern) => {
      for (let column = 0; column < format.columns; column += 1) {
        const symbol = pattern[column];
        if (
          row >= 2 &&
          working[(row - 1) * format.columns + column] === symbol &&
          working[(row - 2) * format.columns + column] === symbol
        ) {
          return false;
        }
        if (counts[column][symbol] >= requiredPerColumn) {
          return false;
        }
      }
      return true;
    });

    for (const pattern of shuffle(candidates, random)) {
      nodes += 1;
      if (nodes > MAX_FULL_SOLUTION_NODES) {
        exhausted = true;
        return false;
      }

      for (let column = 0; column < format.columns; column += 1) {
        const symbol = pattern[column];
        working[row * format.columns + column] = symbol;
        counts[column][symbol] += 1;
      }

      if (countsAllowCompletion(row + 1) && search(row + 1)) {
        return true;
      }

      for (let column = 0; column < format.columns; column += 1) {
        const symbol = pattern[column];
        counts[column][symbol] -= 1;
        working[row * format.columns + column] = 'empty';
      }
      if (exhausted) {
        return false;
      }
    }
    return false;
  };

  return search(0) ? working : null;
}

function digPuzzle(
  solution: readonly CellValue[],
  format: GridFormat,
  difficulty: Difficulty,
  random: SeededRandom,
): DigResult | null {
  const working = [...solution];
  const indices = shuffle(working.map((_, index) => index), random);

  for (const index of indices) {
    const symbol = working[index];
    working[index] = 'empty';

    const metrics = measureDifficulty(working, format);
    if (!metrics.solved) {
      working[index] = symbol;
      continue;
    }

    if (metrics.difficulty === difficulty) {
      return { cells: [...working], metrics };
    }

    if (difficulty === 'leicht' && metrics.givenRatio < 0.45) {
      break;
    }
    if (difficulty === 'mittel' && metrics.givenRatio < 0.3) {
      break;
    }
  }

  return null;
}

function arraysEqual(left: readonly CellValue[], right: readonly CellValue[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function validateLogicalPath(
  puzzle: Puzzle,
  solution: readonly CellValue[],
  format: GridFormat,
): boolean {
  const expected = format.rows * format.columns;
  if (puzzle.initialCells.length !== expected || solution.length !== expected) {
    return false;
  }

  const working = [...puzzle.initialCells];
  while (working.some((value) => value === 'empty')) {
    const next = getLogicalNextStep(working, format);
    if (!next) {
      return false;
    }

    const index = getCellIndex(format, next.position);
    if (next.symbol !== solution[index]) {
      return false;
    }
    working[index] = next.symbol;
  }

  return isSolved(working, format) && arraysEqual(working, solution);
}

export function validateGeneratedPuzzle(
  generated: GeneratedPuzzle,
  format: GridFormat,
): boolean {
  const { puzzle, solution } = generated;
  if (puzzle.initialCells.length !== format.rows * format.columns) {
    return false;
  }

  const solutions = findSolutions(puzzle.initialCells, format, 2);
  if (solutions.length !== 1 || !arraysEqual(solutions[0], solution)) {
    return false;
  }

  const metrics = measureDifficulty(puzzle.initialCells, format);
  if (metrics.difficulty !== puzzle.difficulty) {
    return false;
  }

  return validateLogicalPath(puzzle, solution, format);
}

export function generatePuzzle(
  format: GridFormat,
  difficulty: Difficulty,
  seed: string,
  options: GeneratorOptions = {},
): GeneratedPuzzle {
  const maxAttempts = options.maxAttempts ?? 8;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) {
    throw new RangeError('maxAttempts muss eine positive ganze Zahl sein.');
  }

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const random = createSeededRandom(
      `${seed}:${format.rows}x${format.columns}:${difficulty}:${attempt}`,
    );
    const solution = generateFullSolution(format, random);
    if (solution === null) {
      continue;
    }
    const dug = digPuzzle(solution, format, difficulty, random);
    if (!dug) {
      continue;
    }

    const generated: GeneratedPuzzle = {
      puzzle: {
        id: `prototype-${format.rows}x${format.columns}-${difficulty}-${seed}-${attempt}`,
        rows: format.rows,
        columns: format.columns,
        difficulty,
        initialCells: dug.cells,
      },
      solution,
      metrics: dug.metrics,
    };

    if (validateGeneratedPuzzle(generated, format)) {
      return generated;
    }
  }

  throw new Error(
    `Kein gültiges ${difficulty}-Rätsel für ${format.rows}x${format.columns} nach ${maxAttempts} Versuchen gefunden.`,
  );
}
