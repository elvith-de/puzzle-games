import type { GameState, Puzzle } from './types';

export function createGameState(puzzle: Puzzle): GameState {
  const expected = puzzle.rows * puzzle.columns;
  if (puzzle.initialCells.length !== expected) {
    throw new RangeError(`Erwartet ${expected} Ausgangszellen, erhalten ${puzzle.initialCells.length}.`);
  }

  return {
    puzzle,
    cells: [...puzzle.initialCells],
  };
}
