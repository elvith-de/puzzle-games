import { getCandidateSymbols } from '../src/game/candidates';
import { getLogicalNextStep, solveLogically } from '../src/game/logical-solver';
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

interface NextCell {
  index: number;
  candidates: CellSymbol[];
}

interface DigResult {
  cells: CellValue[];
  metrics: DifficultyMetrics;
}

function selectRandomNextCell(
  cells: readonly CellValue[],
  format: GridFormat,
  random: SeededRandom,
): NextCell | null {
  let best: NextCell[] = [];

  for (let index = 0; index < cells.length; index += 1) {
    if (cells[index] !== 'empty') {
      continue;
    }

    const position = {
      row: Math.floor(index / format.columns),
      column: index % format.columns,
    };
    const candidates = getCandidateSymbols(cells, format, position);
    if (candidates.length === 0) {
      return { index, candidates };
    }

    if (best.length === 0 || candidates.length < best[0].candidates.length) {
      best = [{ index, candidates }];
    } else if (candidates.length === best[0].candidates.length) {
      best.push({ index, candidates });
    }
  }

  if (best.length === 0) {
    return null;
  }
  return best[Math.floor(random() * best.length)];
}

function generateFullSolution(format: GridFormat, random: SeededRandom): CellValue[] {
  const working = Array<CellValue>(format.rows * format.columns).fill('empty');

  const search = (): boolean => {
    const next = selectRandomNextCell(working, format, random);
    if (next === null) {
      return isSolved(working, format);
    }

    for (const symbol of shuffle(next.candidates, random)) {
      working[next.index] = symbol;
      if (search()) {
        return true;
      }
    }
    working[next.index] = 'empty';
    return false;
  };

  if (!search()) {
    throw new Error('Es konnte kein vollständiges Lösungsraster erzeugt werden.');
  }
  return working;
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

  if (solveLogically(puzzle.initialCells, format).status !== 'solved') {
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
