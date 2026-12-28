import { describe, expect, it } from 'vitest';
import {
  findAdjacencyConflicts,
  findCountConflicts,
  getCellIndex,
  getConflictReport,
  getLineValues,
  isSolved,
} from '../../src/game/rules';
import type { CellValue, GridFormat } from '../../src/game/types';

const caterpillar = 'caterpillar' as const;
const butterfly = 'butterfly' as const;

function emptyCells(format: GridFormat): CellValue[] {
  return Array<CellValue>(format.rows * format.columns).fill('empty');
}

function setCell(
  cells: CellValue[],
  format: GridFormat,
  row: number,
  column: number,
  value: CellValue,
): void {
  cells[getCellIndex(format, { row, column })] = value;
}

function createSolvedCells(format: GridFormat): CellValue[] {
  const cells = emptyCells(format);

  for (let row = 0; row < format.rows; row += 1) {
    for (let column = 0; column < format.columns; column += 1) {
      const value = (row + column) % 2 === 0 ? caterpillar : butterfly;
      setCell(cells, format, row, column, value);
    }
  }

  return cells;
}

describe('Adjazenzprüfung', () => {
  it('erlaubt zwei gleiche Nachbarn und leere Felder', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    setCell(cells, format, 0, 0, caterpillar);
    setCell(cells, format, 0, 1, caterpillar);
    setCell(cells, format, 2, 0, butterfly);
    setCell(cells, format, 3, 0, butterfly);

    expect(findAdjacencyConflicts(cells, format)).toEqual([]);
    expect(findAdjacencyConflicts(emptyCells(format), format)).toEqual([]);
  });

  it('markiert eine horizontale Dreiergruppe am Zeilenanfang', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    for (let column = 0; column < 3; column += 1) {
      setCell(cells, format, 0, column, caterpillar);
    }

    expect(findAdjacencyConflicts(cells, format)).toEqual([
      { row: 0, column: 0 },
      { row: 0, column: 1 },
      { row: 0, column: 2 },
    ]);
  });

  it('markiert eine vertikale Dreiergruppe am Feldende', () => {
    const format: GridFormat = { rows: 6, columns: 8 };
    const cells = emptyCells(format);
    for (let row = 3; row < 6; row += 1) {
      setCell(cells, format, row, 7, butterfly);
    }

    expect(findAdjacencyConflicts(cells, format)).toEqual([
      { row: 3, column: 7 },
      { row: 4, column: 7 },
      { row: 5, column: 7 },
    ]);
  });

  it('markiert alle Felder einer Vierergruppe', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    for (let column = 1; column < 5; column += 1) {
      setCell(cells, format, 4, column, butterfly);
    }

    expect(findAdjacencyConflicts(cells, format)).toHaveLength(4);
  });

  it('zählt ein Feld an der Kreuzung zweier Konfliktachsen nur einmal', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    for (const column of [1, 2, 3]) {
      setCell(cells, format, 2, column, caterpillar);
    }
    for (const row of [1, 2, 3]) {
      setCell(cells, format, row, 2, caterpillar);
    }

    const positions = findAdjacencyConflicts(cells, format);
    expect(positions).toHaveLength(5);
    expect(new Set(positions.map((position) => `${position.row}:${position.column}`)).size).toBe(5);
  });
});

describe('Anzahlprüfung', () => {
  it('meldet eine Zeile bereits vor dem vollständigen Füllen', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    for (const column of [0, 2, 4]) {
      setCell(cells, format, 0, column, caterpillar);
    }
    expect(findCountConflicts(cells, format)).toEqual([]);

    setCell(cells, format, 0, 5, caterpillar);
    expect(findCountConflicts(cells, format)).toEqual([
      { orientation: 'row', index: 0, symbol: caterpillar, count: 4, limit: 3 },
    ]);
  });

  it('meldet auch eine vorzeitig überfüllte Spalte in einem Rechteck', () => {
    const format: GridFormat = { rows: 6, columns: 8 };
    const cells = emptyCells(format);
    for (const row of [0, 2, 4, 5]) {
      setCell(cells, format, row, 7, butterfly);
    }

    expect(findCountConflicts(cells, format)).toEqual([
      { orientation: 'column', index: 7, symbol: butterfly, count: 4, limit: 3 },
    ]);
  });
});

describe('Abschlussprüfung', () => {
  it('akzeptiert vollständige quadratische und rechteckige Lösungen', () => {
    const formats: GridFormat[] = [
      { rows: 6, columns: 6 },
      { rows: 6, columns: 8 },
      { rows: 10, columns: 12 },
    ];

    for (const format of formats) {
      expect(isSolved(createSolvedCells(format), format)).toBe(true);
    }
  });

  it('erlaubt wiederholte Zeilen und Spalten', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = createSolvedCells(format);

    expect(getLineValues(cells, format, 'row', 0)).toEqual(getLineValues(cells, format, 'row', 2));
    expect(getLineValues(cells, format, 'column', 0)).toEqual(
      getLineValues(cells, format, 'column', 2),
    );
    expect(isSolved(cells, format)).toBe(true);
  });

  it('weist unvollständige Felder zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = createSolvedCells(format);
    setCell(cells, format, 0, 0, 'empty');

    expect(isSolved(cells, format)).toBe(false);
  });

  it('weist vollständige Felder mit unausgeglichenen Zeilen zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const cells = emptyCells(format);
    const evenRow = [caterpillar, caterpillar, butterfly, caterpillar, caterpillar, butterfly];
    const oddRow = [butterfly, butterfly, caterpillar, butterfly, butterfly, caterpillar];

    for (let row = 0; row < format.rows; row += 1) {
      const values = row % 2 === 0 ? evenRow : oddRow;
      for (let column = 0; column < format.columns; column += 1) {
        setCell(cells, format, row, column, values[column]);
      }
    }

    const report = getConflictReport(cells, format);
    expect(report.adjacencyPositions).toEqual([]);
    expect(report.countConflicts).toHaveLength(6);
    expect(isSolved(cells, format)).toBe(false);
  });
});
