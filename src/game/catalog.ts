import { GRID_SIZES } from './types';
import type { Difficulty, GridFormat, GridSize } from './types';

export const CATALOG_VERSION = 1;
export const CATALOG_DIFFICULTIES: readonly Difficulty[] = ['leicht', 'mittel', 'schwer'];

export interface CatalogGroup extends GridFormat {
  difficulty: Difficulty;
  file: string;
  count: number;
}

export interface CatalogIndex {
  version: number;
  puzzleCount: number;
  groups: CatalogGroup[];
}

export function getGroupStem(format: GridFormat, difficulty: Difficulty): string {
  const rows = String(format.rows).padStart(2, '0');
  const columns = String(format.columns).padStart(2, '0');
  return `r${rows}-c${columns}-${difficulty}`;
}

export function getPuzzleId(stem: string, index: number): string {
  return `${stem}-${String(index).padStart(2, '0')}`;
}

export function isGridSize(value: unknown): value is GridSize {
  return typeof value === 'number' && (GRID_SIZES as readonly number[]).includes(value);
}

export function isDifficulty(value: unknown): value is Difficulty {
  return (
    typeof value === 'string' && (CATALOG_DIFFICULTIES as readonly string[]).includes(value)
  );
}
