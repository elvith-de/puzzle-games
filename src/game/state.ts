import type { CellValue, GameState, Puzzle } from './types';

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

export function getNextCellValue(value: CellValue): CellValue {
  if (value === 'empty') {
    return 'caterpillar';
  }
  if (value === 'caterpillar') {
    return 'butterfly';
  }
  return 'empty';
}

export function playCell(state: GameState, index: number): GameState {
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) {
    throw new RangeError('Zellindex liegt außerhalb des Spielfelds.');
  }
  if (state.puzzle.initialCells[index] !== 'empty') {
    return state;
  }

  const cells = [...state.cells];
  cells[index] = getNextCellValue(cells[index]);
  return { puzzle: state.puzzle, cells };
}
