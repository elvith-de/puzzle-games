export const GRID_SIZES = [6, 8, 10, 12, 14] as const;
export const CELL_SYMBOLS = ['caterpillar', 'butterfly'] as const;

export type GridSize = (typeof GRID_SIZES)[number];
export type CellSymbol = (typeof CELL_SYMBOLS)[number];
export type CellValue = CellSymbol | 'empty';
export type Difficulty = 'leicht' | 'mittel' | 'schwer';
export type LineOrientation = 'row' | 'column';

export interface GridFormat {
  rows: GridSize;
  columns: GridSize;
}

export interface Position {
  row: number;
  column: number;
}

export interface Puzzle extends GridFormat {
  id: string;
  difficulty: Difficulty;
  initialCells: readonly CellValue[];
}

export interface CellHistoryEntry {
  index: number;
  previousValue: CellValue;
  nextValue: CellValue;
}

export interface GameState {
  puzzle: Puzzle;
  cells: readonly CellValue[];
  history: readonly CellHistoryEntry[];
  moveCount: number;
  hintCount: number;
}

export interface CountConflict {
  orientation: LineOrientation;
  index: number;
  symbol: CellSymbol;
  count: number;
  limit: number;
}

export interface ConflictReport {
  adjacencyPositions: readonly Position[];
  countConflicts: readonly CountConflict[];
}
