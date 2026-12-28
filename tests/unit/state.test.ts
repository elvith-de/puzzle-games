import { describe, expect, it } from 'vitest';
import { createGameState, playCell } from '../../src/game/state';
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
