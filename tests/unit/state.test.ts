import { describe, expect, it } from 'vitest';
import { createGameState } from '../../src/game/state';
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
