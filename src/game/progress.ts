import { isSolved } from './rules';
import { createGameState } from './state';
import { CELL_SYMBOLS } from './types';
import type {
  CellHistoryEntry,
  CellValue,
  GameState,
  Puzzle,
} from './types';

export interface LastInputSnapshot {
  index: number;
  timestamp: number;
}

export interface GameProgressSnapshot {
  version: 1;
  puzzleId: string;
  cells: readonly CellValue[];
  history: readonly CellHistoryEntry[];
  moveCount: number;
  hintCount: number;
  elapsedMilliseconds: number;
  completed: boolean;
  completedAt?: string;
  updatedAt: string;
  lastInput?: LastInputSnapshot;
}

export interface RestoredGameProgress {
  state: GameState;
  completed: boolean;
  lastInput?: LastInputSnapshot;
}

function isCellValue(value: unknown): value is CellValue {
  return (
    value === 'empty' || CELL_SYMBOLS.some((symbol) => symbol === value)
  );
}

function invalid(detail: string): RangeError {
  return new RangeError(`Ungültiger gespeicherter Spielstand: ${detail}`);
}

export function createGameProgressSnapshot(
  state: GameState,
  elapsedMilliseconds: number,
  lastInput: LastInputSnapshot | undefined,
  timestamp: number,
  completedAt?: string,
): GameProgressSnapshot {
  if (!Number.isFinite(elapsedMilliseconds) || elapsedMilliseconds < 0) {
    throw new RangeError('Die gespeicherte Spielzeit muss nicht negativ und endlich sein.');
  }
  if (completedAt !== undefined) {
    const parsedCompletedAt = Date.parse(completedAt);
    if (
      !Number.isFinite(parsedCompletedAt) ||
      new Date(parsedCompletedAt).toISOString() !== completedAt
    ) {
      throw new RangeError('Der gespeicherte Abschlusszeitpunkt ist ungültig.');
    }
  }

  return {
    version: 1,
    puzzleId: state.puzzle.id,
    cells: [...state.cells],
    history: state.history.map((entry) => ({ ...entry })),
    moveCount: state.moveCount,
    hintCount: state.hintCount,
    elapsedMilliseconds,
    completed: isSolved(state.cells, state.puzzle),
    ...(completedAt ? { completedAt } : {}),
    updatedAt: new Date(timestamp).toISOString(),
    ...(lastInput ? { lastInput: { ...lastInput } } : {}),
  };
}

export function restoreGameProgress(
  puzzle: Puzzle,
  snapshot: GameProgressSnapshot,
): RestoredGameProgress {
  if (typeof snapshot !== 'object' || snapshot === null || Array.isArray(snapshot)) {
    throw invalid('Der Datensatz ist kein Objekt.');
  }
  if (snapshot.version !== 1) {
    throw invalid(`Version ${String(snapshot.version)} wird nicht unterstützt.`);
  }
  if (snapshot.puzzleId !== puzzle.id) {
    throw invalid(`Puzzle-ID ${String(snapshot.puzzleId)} passt nicht zu ${puzzle.id}.`);
  }
  const expectedCells = puzzle.rows * puzzle.columns;
  if (!Array.isArray(snapshot.cells) || snapshot.cells.length !== expectedCells) {
    throw invalid(`Es werden ${expectedCells} Zellwerte erwartet.`);
  }
  if (!snapshot.cells.every(isCellValue)) {
    throw invalid('Die Zellwerte sind ungültig.');
  }
  if (!Array.isArray(snapshot.history)) {
    throw invalid('Die Historie fehlt.');
  }
  if (
    !Number.isInteger(snapshot.moveCount) ||
    snapshot.moveCount < 0 ||
    snapshot.moveCount !== snapshot.history.length
  ) {
    throw invalid('Zugzahl und Historie passen nicht zusammen.');
  }
  if (!Number.isInteger(snapshot.hintCount) || snapshot.hintCount < 0) {
    throw invalid('Die Hinweise-Zahl ist ungültig.');
  }
  if (
    !Number.isFinite(snapshot.elapsedMilliseconds) ||
    snapshot.elapsedMilliseconds < 0
  ) {
    throw invalid('Die Spielzeit ist ungültig.');
  }
  if (typeof snapshot.completed !== 'boolean') {
    throw invalid('Der Abschlussstatus ist ungültig.');
  }
  const updatedAt = Date.parse(snapshot.updatedAt);
  if (!Number.isFinite(updatedAt) || new Date(updatedAt).toISOString() !== snapshot.updatedAt) {
    throw invalid('Der Aktualisierungszeitpunkt ist ungültig.');
  }

  const replay = createGameState(puzzle);
  const cells = [...replay.cells];
  for (const entry of snapshot.history) {
    const entryIndex =
      typeof entry === 'object' && entry !== null && !Array.isArray(entry)
        ? entry.index
        : undefined;
    if (
      typeof entry !== 'object' ||
      entry === null ||
      Array.isArray(entry) ||
      !Number.isInteger(entry.index) ||
      entry.index < 0 ||
      entry.index >= expectedCells ||
      !isCellValue(entry.previousValue) ||
      !isCellValue(entry.nextValue) ||
      puzzle.initialCells[entry.index] !== 'empty' ||
      cells[entry.index] !== entry.previousValue
    ) {
      throw invalid(`Historieneintrag für Feld ${String(entryIndex)} ist ungültig.`);
    }
    cells[entry.index] = entry.nextValue;
  }
  if (!cells.every((value, index) => value === snapshot.cells[index])) {
    throw invalid('Die Zellwerte passen nicht zur Historie.');
  }

  const completed = isSolved(snapshot.cells, puzzle);
  if (snapshot.completed !== completed) {
    throw invalid('Der Abschlussstatus passt nicht zum Spielfeld.');
  }

  let lastInput: LastInputSnapshot | undefined;
  if (snapshot.lastInput !== undefined) {
    const candidate = snapshot.lastInput;
    const lastEntry = snapshot.history.at(-1);
    if (
      typeof candidate !== 'object' ||
      candidate === null ||
      Array.isArray(candidate) ||
      !Number.isInteger(candidate.index) ||
      !Number.isFinite(candidate.timestamp) ||
      candidate.timestamp < 0 ||
      candidate.timestamp > updatedAt ||
      !lastEntry ||
      candidate.index !== lastEntry.index
    ) {
      throw invalid('Die letzte Eingabe ist ungültig.');
    }
    lastInput = { index: candidate.index, timestamp: candidate.timestamp };
  }

  return {
    state: {
      puzzle,
      cells: [...snapshot.cells],
      history: snapshot.history.map((entry) => ({ ...entry })),
      moveCount: snapshot.moveCount,
      hintCount: snapshot.hintCount,
    },
    completed,
    ...(lastInput ? { lastInput } : {}),
  };
}
