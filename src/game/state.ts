import type { CellValue, GameState, Puzzle } from './types';

export function createGameState(puzzle: Puzzle): GameState {
  const expected = puzzle.rows * puzzle.columns;
  if (puzzle.initialCells.length !== expected) {
    throw new RangeError(`Erwartet ${expected} Ausgangszellen, erhalten ${puzzle.initialCells.length}.`);
  }

  return {
    puzzle,
    cells: [...puzzle.initialCells],
    history: [],
    moveCount: 0,
    hintCount: 0,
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

export interface PlayCellOptions {
  groupWithPrevious?: boolean;
}

export function playCell(
  state: GameState,
  index: number,
  options: PlayCellOptions = {},
): GameState {
  if (!Number.isInteger(index) || index < 0 || index >= state.cells.length) {
    throw new RangeError('Zellindex liegt außerhalb des Spielfelds.');
  }
  if (state.puzzle.initialCells[index] !== 'empty') {
    return state;
  }

  const previousValue = state.cells[index];
  const nextValue = getNextCellValue(previousValue);
  const cells = [...state.cells];
  cells[index] = nextValue;
  const lastMove = state.history.at(-1);

  if (options.groupWithPrevious && lastMove?.index === index) {
    return {
      ...state,
      cells,
      history: [
        ...state.history.slice(0, -1),
        { ...lastMove, nextValue },
      ],
    };
  }

  return {
    ...state,
    cells,
    history: [...state.history, { index, previousValue, nextValue }],
    moveCount: state.moveCount + 1,
  };
}

export function undoLastMove(state: GameState): GameState {
  const lastMove = state.history.at(-1);
  if (!lastMove) {
    return state;
  }

  const cells = [...state.cells];
  cells[lastMove.index] = lastMove.previousValue;
  return {
    ...state,
    cells,
    history: state.history.slice(0, -1),
    moveCount: state.moveCount - 1,
  };
}

export function registerHint(state: GameState): GameState {
  return { ...state, hintCount: state.hintCount + 1 };
}

export function resetGameState(state: GameState): GameState {
  return createGameState(state.puzzle);
}
