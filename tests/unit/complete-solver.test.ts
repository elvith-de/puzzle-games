import { describe, expect, it } from 'vitest';
import { findSolutions } from '../../tools/complete-solver';
import type { GridFormat } from '../../src/game/types';
import {
  caterpillar,
  createEmptyCells,
  createSolvedCells,
  setCell,
} from './solver-helpers';

describe('findSolutions', () => {
  it('findet genau eine Lösung bei quadratischen und rechteckigen Fast-Lösungen', () => {
    const formats: GridFormat[] = [
      { rows: 6, columns: 6 },
      { rows: 6, columns: 8 },
    ];

    for (const format of formats) {
      const solved = createSolvedCells(format);
      const cells = [...solved];
      setCell(cells, format, 0, 0, 'empty');
      const before = [...cells];

      const solutions = findSolutions(cells, format);

      expect(solutions).toHaveLength(1);
      expect(solutions[0]).toEqual(solved);
      expect(cells).toEqual(before);
    }
  });

  it('findet bei einem leeren Feld zwei verschiedene Lösungen und stoppt beim Limit', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const solutions = findSolutions(createEmptyCells(format), format, 2);

    expect(solutions).toHaveLength(2);
    expect(solutions[0]).not.toEqual(solutions[1]);
  });

  it('liefert bei widersprüchlichen Vorgaben keine Lösung', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = createEmptyCells(format);
    for (let column = 0; column < 3; column += 1) {
      setCell(cells, format, 0, column, caterpillar);
    }

    expect(findSolutions(cells, format)).toEqual([]);
  });

  it('weist ein ungültiges Lösungslimit zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    expect(() => findSolutions(createEmptyCells(format), format, 0)).toThrow(RangeError);
  });
});
