import { getCellIndex } from '../../src/game/rules';
import type { CellValue, GridFormat } from '../../src/game/types';

export const caterpillar = 'caterpillar' as const;
export const butterfly = 'butterfly' as const;

export function createEmptyCells(format: GridFormat): CellValue[] {
  return Array<CellValue>(format.rows * format.columns).fill('empty');
}

export function setCell(
  cells: CellValue[],
  format: GridFormat,
  row: number,
  column: number,
  value: CellValue,
): void {
  cells[getCellIndex(format, { row, column })] = value;
}

export function createSolvedCells(format: GridFormat): CellValue[] {
  const cells = createEmptyCells(format);
  for (let row = 0; row < format.rows; row += 1) {
    for (let column = 0; column < format.columns; column += 1) {
      setCell(
        cells,
        format,
        row,
        column,
        (row + column) % 2 === 0 ? caterpillar : butterfly,
      );
    }
  }
  return cells;
}
