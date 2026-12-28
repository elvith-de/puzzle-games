import { getGridFormats } from '../game/rules';
import type { CellValue, GridFormat, Puzzle } from '../game/types';

export interface FormatOption {
  value: string;
  label: string;
  format: GridFormat;
}

export interface GridCellView {
  index: number;
  row: number;
  column: number;
  value: CellValue;
  given: boolean;
  symbol: string;
  label: string;
}

export function getFormatOptions(): FormatOption[] {
  return getGridFormats().map((format) => ({
    value: `${format.rows}x${format.columns}`,
    label: `${format.rows}×${format.columns}`,
    format: { rows: format.rows, columns: format.columns },
  }));
}

export function parseFormat(value: string): GridFormat {
  const option = getFormatOptions().find((candidate) => candidate.value === value);
  if (!option) {
    throw new RangeError(`Unbekanntes Feldformat: ${value}`);
  }
  return { rows: option.format.rows, columns: option.format.columns };
}

export function createDemoPuzzle(format: GridFormat): Puzzle {
  const initialCells = Array<CellValue>(format.rows * format.columns).fill('empty');

  for (let row = 0; row < format.rows; row += 1) {
    for (let column = 0; column < format.columns; column += 1) {
      const index = row * format.columns + column;
      if (index % 3 !== 0) {
        initialCells[index] = (row + column) % 2 === 0 ? 'caterpillar' : 'butterfly';
      }
    }
  }

  return {
    id: `demo-${format.rows}x${format.columns}`,
    rows: format.rows,
    columns: format.columns,
    difficulty: 'leicht',
    initialCells,
  };
}

function getSymbol(value: CellValue): string {
  if (value === 'caterpillar') {
    return '🐛';
  }
  if (value === 'butterfly') {
    return '🦋';
  }
  return '';
}

function getValueLabel(value: CellValue): string {
  if (value === 'caterpillar') {
    return 'Raupe';
  }
  if (value === 'butterfly') {
    return 'Schmetterling';
  }
  return 'leer';
}

export function createGridCellViews(
  puzzle: Puzzle,
  cells: readonly CellValue[] = puzzle.initialCells,
): GridCellView[] {
  const expected = puzzle.rows * puzzle.columns;
  if (puzzle.initialCells.length !== expected || cells.length !== expected) {
    throw new RangeError(`Erwartet ${expected} Zellen.`);
  }

  return cells.map((value, index) => {
    const row = Math.floor(index / puzzle.columns);
    const column = index % puzzle.columns;
    const given = puzzle.initialCells[index] !== 'empty';
    const origin = given ? 'Vorgabe' : value === 'empty' ? 'eigenes Feld' : 'eigener Eintrag';

    return {
      index,
      row,
      column,
      value,
      given,
      symbol: getSymbol(value),
      label: `Zeile ${row + 1}, Spalte ${column + 1}: ${getValueLabel(value)}, ${origin}`,
    };
  });
}
