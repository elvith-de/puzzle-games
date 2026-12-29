import { describe, expect, it } from 'vitest';
import {
  createGameProgressSnapshot,
  restoreGameProgress,
} from '../../src/game/progress';
import type { GameProgressSnapshot } from '../../src/game/progress';
import { createGameState, playCell, registerHint } from '../../src/game/state';
import type { CellValue, Puzzle } from '../../src/game/types';
import { createSolvedCells } from './solver-helpers';

function createPuzzle(initialCells: readonly CellValue[]): Puzzle {
  return {
    id: 'r06-c06-leicht-00',
    rows: 6,
    columns: 6,
    difficulty: 'leicht',
    initialCells,
  };
}

function createSnapshot(): { puzzle: Puzzle; snapshot: GameProgressSnapshot } {
  const initialCells = Array<CellValue>(36).fill('empty');
  initialCells[0] = 'caterpillar';
  const puzzle = createPuzzle(initialCells);
  let state = createGameState(puzzle);
  state = playCell(state, 1);
  state = playCell(state, 1, { groupWithPrevious: true });
  state = registerHint(state);
  const snapshot = createGameProgressSnapshot(
    state,
    1234,
    { index: 1, timestamp: 1000 },
    2000,
    '1970-01-01T00:00:01.500Z',
  );
  return { puzzle, snapshot };
}

describe('Game-Progress-Snapshots', () => {
  it('stellt Feld, gruppierte Historie, Zähler und letzte Eingabe wieder her', () => {
    const { puzzle, snapshot } = createSnapshot();

    const restored = restoreGameProgress(puzzle, snapshot);

    expect(restored.state.cells).toEqual(snapshot.cells);
    expect(restored.state.history).toEqual(snapshot.history);
    expect(restored.state.history).toHaveLength(1);
    expect(restored.state.moveCount).toBe(1);
    expect(restored.state.hintCount).toBe(1);
    expect(restored.completed).toBe(false);
    expect(restored.lastInput).toEqual({ index: 1, timestamp: 1000 });
    expect(snapshot.elapsedMilliseconds).toBe(1234);
    expect(snapshot.completedAt).toBe('1970-01-01T00:00:01.500Z');

    (restored.state.cells as CellValue[])[1] = 'empty';
    expect(snapshot.cells[1]).toBe('butterfly');
  });

  it('übernimmt einen fachlich tatsächlichen Abschluss', () => {
    const solvedCells = createSolvedCells({ rows: 6, columns: 6 });
    const initialCells = solvedCells.map((value, index): CellValue =>
      index === 0 ? 'empty' : value,
    );
    const puzzle = createPuzzle(initialCells);
    let state = createGameState(puzzle);
    while (state.cells[0] !== solvedCells[0]) {
      state = playCell(state, 0);
    }
    const snapshot = createGameProgressSnapshot(state, 5000, undefined, 5000);

    expect(snapshot.completed).toBe(true);
    expect(restoreGameProgress(puzzle, snapshot).completed).toBe(true);
  });

  it('weist inkonsistente oder beschädigte Snapshots zurück', () => {
    const { puzzle, snapshot } = createSnapshot();
    const changedGiven = snapshot.cells.map((value, index): CellValue =>
      index === 0 ? 'empty' : value,
    );
    const invalidSnapshots: GameProgressSnapshot[] = [
      { ...snapshot, puzzleId: 'andere-id' },
      { ...snapshot, cells: snapshot.cells.slice(1) },
      { ...snapshot, cells: changedGiven },
      { ...snapshot, moveCount: 2 },
      { ...snapshot, hintCount: -1 },
      { ...snapshot, elapsedMilliseconds: -1 },
      { ...snapshot, completed: true },
      { ...snapshot, updatedAt: 'kein-datum' },
      { ...snapshot, lastInput: { index: 2, timestamp: 1000 } },
      { ...snapshot, lastInput: null as never },
      { ...snapshot, history: [null as never] },
      {
        ...snapshot,
        history: [{ index: 1, previousValue: 'empty', nextValue: 'empty' }],
      },
    ];

    for (const invalid of invalidSnapshots) {
      expect(() => restoreGameProgress(puzzle, invalid)).toThrow(
        /Ungültiger gespeicherter Spielstand/,
      );
    }
    expect(() => restoreGameProgress(puzzle, null as never)).toThrow(
      /Datensatz ist kein Objekt/,
    );
  });

  it('weist ungültige Abschlusszeitpunkte bereits beim Erzeugen zurück', () => {
    const { puzzle } = createSnapshot();
    const state = createGameState(puzzle);

    expect(() =>
      createGameProgressSnapshot(state, 0, undefined, 0, 'gestern'),
    ).toThrow(/Abschlusszeitpunkt/);
  });
});
