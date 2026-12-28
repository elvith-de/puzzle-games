import { CELL_SYMBOLS, GRID_SIZES } from './types';
import type {
  CellValue,
  ConflictReport,
  CountConflict,
  GridFormat,
  LineOrientation,
  Position,
} from './types';

export function getGridFormats(): GridFormat[] {
  return GRID_SIZES.flatMap((rows) => GRID_SIZES.map((columns) => ({ rows, columns })));
}

export function getCellIndex(format: GridFormat, position: Position): number {
  if (
    !Number.isInteger(position.row) ||
    !Number.isInteger(position.column) ||
    position.row < 0 ||
    position.row >= format.rows ||
    position.column < 0 ||
    position.column >= format.columns
  ) {
    throw new RangeError('Position liegt außerhalb des Spielfelds.');
  }

  return position.row * format.columns + position.column;
}

function assertCellsLength(cells: readonly CellValue[], format: GridFormat): void {
  const expected = format.rows * format.columns;
  if (cells.length !== expected) {
    throw new RangeError(`Erwartet ${expected} Zellen, erhalten ${cells.length}.`);
  }
}

function getLineIndices(format: GridFormat, orientation: LineOrientation, index: number): number[] {
  const lineLength = orientation === 'row' ? format.columns : format.rows;
  const lineCount = orientation === 'row' ? format.rows : format.columns;

  if (!Number.isInteger(index) || index < 0 || index >= lineCount) {
    throw new RangeError('Linienindex liegt außerhalb des Spielfelds.');
  }

  return Array.from({ length: lineLength }, (_, offset) =>
    orientation === 'row' ? index * format.columns + offset : offset * format.columns + index,
  );
}

export function getLineValues(
  cells: readonly CellValue[],
  format: GridFormat,
  orientation: LineOrientation,
  index: number,
): CellValue[] {
  assertCellsLength(cells, format);
  return getLineIndices(format, orientation, index).map((cellIndex) => cells[cellIndex]);
}

function findRunConflictIndices(values: readonly CellValue[]): number[] {
  const conflicts = new Set<number>();
  let runStart = 0;

  for (let index = 1; index <= values.length; index += 1) {
    const continues =
      index < values.length && values[runStart] !== 'empty' && values[index] === values[runStart];

    if (continues) {
      continue;
    }

    if (values[runStart] !== 'empty' && index - runStart >= 3) {
      for (let conflictIndex = runStart; conflictIndex < index; conflictIndex += 1) {
        conflicts.add(conflictIndex);
      }
    }

    runStart = index;
  }

  return [...conflicts];
}

export function findAdjacencyConflicts(
  cells: readonly CellValue[],
  format: GridFormat,
): Position[] {
  assertCellsLength(cells, format);
  const positions = new Map<string, Position>();

  const inspectLine = (orientation: LineOrientation, index: number): void => {
    const values = getLineValues(cells, format, orientation, index);
    for (const offset of findRunConflictIndices(values)) {
      const position =
        orientation === 'row'
          ? { row: index, column: offset }
          : { row: offset, column: index };
      positions.set(`${position.row}:${position.column}`, position);
    }
  };

  for (let row = 0; row < format.rows; row += 1) {
    inspectLine('row', row);
  }
  for (let column = 0; column < format.columns; column += 1) {
    inspectLine('column', column);
  }

  return [...positions.values()].sort(
    (left, right) => left.row - right.row || left.column - right.column,
  );
}

export function findCountConflicts(
  cells: readonly CellValue[],
  format: GridFormat,
): CountConflict[] {
  assertCellsLength(cells, format);
  const conflicts: CountConflict[] = [];

  const inspectLine = (orientation: LineOrientation, index: number): void => {
    const values = getLineValues(cells, format, orientation, index);
    const limit = values.length / 2;

    for (const symbol of CELL_SYMBOLS) {
      const count = values.filter((value) => value === symbol).length;
      if (count > limit) {
        conflicts.push({ orientation, index, symbol, count, limit });
      }
    }
  };

  for (let row = 0; row < format.rows; row += 1) {
    inspectLine('row', row);
  }
  for (let column = 0; column < format.columns; column += 1) {
    inspectLine('column', column);
  }

  return conflicts;
}

export function getConflictReport(
  cells: readonly CellValue[],
  format: GridFormat,
): ConflictReport {
  return {
    adjacencyPositions: findAdjacencyConflicts(cells, format),
    countConflicts: findCountConflicts(cells, format),
  };
}

export function isSolved(cells: readonly CellValue[], format: GridFormat): boolean {
  assertCellsLength(cells, format);
  if (cells.some((value) => value === 'empty')) {
    return false;
  }

  const report = getConflictReport(cells, format);
  return report.adjacencyPositions.length === 0 && report.countConflicts.length === 0;
}
