import { getCellIndex, getLineValues } from './rules';
import { CELL_SYMBOLS } from './types';
import type { CellSymbol, CellValue, GridFormat, Position } from './types';

export function getOtherSymbol(symbol: CellSymbol): CellSymbol {
  return symbol === 'caterpillar' ? 'butterfly' : 'caterpillar';
}

function createsTriple(
  cells: readonly CellValue[],
  format: GridFormat,
  position: Position,
  symbol: CellSymbol,
): boolean {
  const matches = (row: number, column: number): boolean => {
    if (row === position.row && column === position.column) {
      return true;
    }
    return cells[getCellIndex(format, { row, column })] === symbol;
  };

  for (let start = position.column - 2; start <= position.column; start += 1) {
    if (start < 0 || start + 2 >= format.columns) {
      continue;
    }
    if (
      matches(position.row, start) &&
      matches(position.row, start + 1) &&
      matches(position.row, start + 2)
    ) {
      return true;
    }
  }

  for (let start = position.row - 2; start <= position.row; start += 1) {
    if (start < 0 || start + 2 >= format.rows) {
      continue;
    }
    if (
      matches(start, position.column) &&
      matches(start + 1, position.column) &&
      matches(start + 2, position.column)
    ) {
      return true;
    }
  }

  return false;
}

export function getCandidateSymbols(
  cells: readonly CellValue[],
  format: GridFormat,
  position: Position,
): CellSymbol[] {
  const expected = format.rows * format.columns;
  if (cells.length !== expected) {
    throw new RangeError(`Erwartet ${expected} Zellen, erhalten ${cells.length}.`);
  }

  const cellIndex = getCellIndex(format, position);
  if (cells[cellIndex] !== 'empty') {
    return [];
  }

  const row = getLineValues(cells, format, 'row', position.row);
  const column = getLineValues(cells, format, 'column', position.column);

  return CELL_SYMBOLS.filter((symbol) => {
    const rowCount = row.filter((value) => value === symbol).length;
    const columnCount = column.filter((value) => value === symbol).length;
    if (rowCount >= format.columns / 2 || columnCount >= format.rows / 2) {
      return false;
    }

    return !createsTriple(cells, format, position, symbol);
  });
}
