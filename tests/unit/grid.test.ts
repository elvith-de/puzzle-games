import { describe, expect, it } from 'vitest';
import { getCellIndex, getGridFormats, getLineValues } from '../../src/game/rules';
import type { CellValue, GridFormat } from '../../src/game/types';

const rectangular: GridFormat = { rows: 6, columns: 8 };

describe('getGridFormats', () => {
  it('enthält genau die 25 erlaubten Formate ohne Duplikate', () => {
    const formats = getGridFormats();
    const keys = formats.map((format) => `${format.rows}x${format.columns}`);

    expect(formats).toHaveLength(25);
    expect(new Set(keys).size).toBe(25);
    expect(formats[0]).toEqual({ rows: 6, columns: 6 });
    expect(formats.at(-1)).toEqual({ rows: 14, columns: 14 });
    expect(formats).toContainEqual({ rows: 6, columns: 8 });
    expect(formats).toContainEqual({ rows: 8, columns: 6 });
    expect(formats).toContainEqual({ rows: 10, columns: 12 });
  });
});

describe('Zell- und Linienzugriff', () => {
  it('adressiert Zellen zeilenweise und liest Zeilen sowie Spalten', () => {
    const cells: CellValue[] = Array<CellValue>(48).fill('empty');
    const rowPosition = { row: 2, column: 3 };
    const columnPosition = { row: 4, column: 3 };
    cells[getCellIndex(rectangular, rowPosition)] = 'caterpillar';
    cells[getCellIndex(rectangular, columnPosition)] = 'butterfly';

    expect(getCellIndex(rectangular, { row: 0, column: 0 })).toBe(0);
    expect(getCellIndex(rectangular, { row: 5, column: 7 })).toBe(47);

    const row = getLineValues(cells, rectangular, 'row', 2);
    const column = getLineValues(cells, rectangular, 'column', 3);
    expect(row).toHaveLength(8);
    expect(row[3]).toBe('caterpillar');
    expect(row.filter((value) => value !== 'empty')).toHaveLength(1);
    expect(column).toHaveLength(6);
    expect(column[2]).toBe('caterpillar');
    expect(column[4]).toBe('butterfly');
  });

  it('weist ungültige Positionen und Linienindizes zurück', () => {
    const cells: CellValue[] = Array<CellValue>(48).fill('empty');

    expect(() => getCellIndex(rectangular, { row: 6, column: 0 })).toThrow(RangeError);
    expect(() => getCellIndex(rectangular, { row: 0, column: 8 })).toThrow(RangeError);
    expect(() => getCellIndex(rectangular, { row: 0.5, column: 0 })).toThrow(RangeError);
    expect(() => getLineValues(cells, rectangular, 'row', 6)).toThrow(RangeError);
    expect(() => getLineValues(cells, rectangular, 'column', 8)).toThrow(RangeError);
    expect(() => getLineValues(cells.slice(1), rectangular, 'row', 0)).toThrow(RangeError);
  });
});
