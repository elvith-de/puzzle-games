import { describe, expect, it } from 'vitest';
import {
  createGameState,
  playCell,
  registerHint,
  resetGameState,
  undoLastMove,
} from '../../src/game/state';
import type { CellValue, Puzzle } from '../../src/game/types';

function createPuzzle(initialCells: readonly CellValue[]): Puzzle {
  return {
    id: 'test-puzzle',
    rows: 6,
    columns: 6,
    difficulty: 'leicht',
    initialCells,
  };
}

describe('createGameState', () => {
  it('übernimmt die Ausgangszellen in eine unabhängige Arbeitskopie', () => {
    const initialCells: CellValue[] = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'caterpillar';
    const puzzle = createPuzzle(initialCells);

    const state = createGameState(puzzle);

    expect(state.puzzle).toBe(puzzle);
    expect(state.cells).toEqual(initialCells);
    expect(state.cells).not.toBe(initialCells);
    expect(state.history).toEqual([]);
    expect(state.moveCount).toBe(0);
    expect(state.hintCount).toBe(0);
  });

  it('weist eine falsche Anzahl von Ausgangszellen zurück', () => {
    const puzzle = createPuzzle(Array<CellValue>(35).fill('empty'));
    expect(() => createGameState(puzzle)).toThrow(RangeError);
  });
});

describe('playCell', () => {
  it('durchläuft leer, Raupe, Schmetterling und leer ohne den Ausgangszustand zu verändern', () => {
    const initial = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    const caterpillar = playCell(initial, 0);
    const butterfly = playCell(caterpillar, 0);
    const empty = playCell(butterfly, 0);

    expect(caterpillar.cells[0]).toBe('caterpillar');
    expect(butterfly.cells[0]).toBe('butterfly');
    expect(empty.cells[0]).toBe('empty');
    expect(empty.moveCount).toBe(3);
    expect(empty.history.map((entry) => entry.nextValue)).toEqual([
      'caterpillar',
      'butterfly',
      'empty',
    ]);
    expect(initial.cells[0]).toBe('empty');
    expect(caterpillar.cells).not.toBe(initial.cells);
  });

  it('lässt Vorgaben unverändert und liefert denselben Zustand', () => {
    const initialCells = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'butterfly';
    const state = createGameState(createPuzzle(initialCells));

    expect(playCell(state, 0)).toBe(state);
    expect(state.cells[0]).toBe('butterfly');
  });

  it('weist ungültige Zellindizes zurück', () => {
    const state = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    expect(() => playCell(state, -1)).toThrow(RangeError);
    expect(() => playCell(state, 36)).toThrow(RangeError);
    expect(() => playCell(state, 0.5)).toThrow(RangeError);
  });
});

describe('playCell mit Eingabegruppen', () => {
  it('ändert bei Gruppierung nur den Endwert und zählt die Folge als einen Zug', () => {
    const initial = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    const first = playCell(initial, 0);
    const second = playCell(first, 0, { groupWithPrevious: true });

    expect(second.cells[0]).toBe('butterfly');
    expect(second.moveCount).toBe(1);
    expect(second.history).toEqual([
      { index: 0, previousValue: 'empty', nextValue: 'butterfly' },
    ]);

    const undone = undoLastMove(second);
    expect(undone.cells[0]).toBe('empty');
    expect(undone.moveCount).toBe(0);
    expect(undone.history).toEqual([]);
    expect(second.cells[0]).toBe('butterfly');
  });

  it('beginnt trotz Gruppierungsflag bei einem anderen Feld einen neuen Zug', () => {
    const initial = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    const first = playCell(initial, 0);
    const second = playCell(first, 1, { groupWithPrevious: true });

    expect(second.moveCount).toBe(2);
    expect(second.history).toHaveLength(2);
  });
});

describe('registerHint', () => {
  it('erhöht nur den Hinweise-Zähler und bleibt beliebig oft aufrufbar', () => {
    const initial = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    const played = playCell(initial, 0);

    const hinted = registerHint(played);
    const hintedTwice = registerHint(hinted);

    expect(hinted.hintCount).toBe(1);
    expect(hintedTwice.hintCount).toBe(2);
    expect(hinted.cells).toBe(played.cells);
    expect(hinted.history).toBe(played.history);
    expect(hinted.moveCount).toBe(played.moveCount);
    expect(played.hintCount).toBe(0);
  });
});

describe('undoLastMove', () => {
  it('nimmt mehrere Züge in umgekehrter Reihenfolge zurück und erhält den Hinweise-Zähler', () => {
    const initial = createGameState(createPuzzle(Array<CellValue>(36).fill('empty')));
    const first = playCell({ ...initial, hintCount: 2 }, 0);
    const second = playCell(first, 1);
    const third = playCell(second, 0);

    const undoneOnce = undoLastMove(third);
    expect(undoneOnce.cells[0]).toBe('caterpillar');
    expect(undoneOnce.cells[1]).toBe('caterpillar');
    expect(undoneOnce.moveCount).toBe(2);
    expect(undoneOnce.hintCount).toBe(2);

    const undoneTwice = undoLastMove(undoneOnce);
    expect(undoneTwice.cells[1]).toBe('empty');
    expect(undoneTwice.moveCount).toBe(1);

    const undoneThrice = undoLastMove(undoneTwice);
    expect(undoneThrice.cells).toEqual(initial.cells);
    expect(undoneThrice.history).toEqual([]);
    expect(undoneThrice.moveCount).toBe(0);
    expect(undoneThrice.hintCount).toBe(2);
    expect(undoLastMove(undoneThrice)).toBe(undoneThrice);

    expect(third.cells[0]).toBe('butterfly');
    expect(third.moveCount).toBe(3);
    expect(third.history).toHaveLength(3);
  });
});

describe('resetGameState', () => {
  it('stellt Vorgaben und alle Zähler wieder her, ohne den vorherigen Zustand zu verändern', () => {
    const initialCells = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'butterfly';
    const initial = createGameState(createPuzzle(initialCells));
    const played = playCell(initial, 1);
    const withHints = { ...played, hintCount: 4 };

    const reset = resetGameState(withHints);

    expect(reset.cells).toEqual(initialCells);
    expect(reset.cells).not.toBe(withHints.cells);
    expect(reset.history).toEqual([]);
    expect(reset.moveCount).toBe(0);
    expect(reset.hintCount).toBe(0);
    expect(withHints.cells[1]).toBe('caterpillar');
    expect(withHints.moveCount).toBe(1);
    expect(withHints.hintCount).toBe(4);
  });
});
