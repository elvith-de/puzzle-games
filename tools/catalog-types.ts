import type { Difficulty, GridFormat } from '../src/game/types';

export const CATALOG_VERSION = 1;
export const CATALOG_DIFFICULTIES: readonly Difficulty[] = ['leicht', 'mittel', 'schwer'];

export interface CatalogOptions {
  formats?: readonly GridFormat[];
  puzzlesPerGroup?: number;
  seedPrefix?: string;
}

export interface CatalogFile {
  path: string;
  content: string;
}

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

export function serializeCatalog(value: unknown): string {
  const serialized = JSON.stringify(value, null, 2);
  if (serialized === undefined) {
    throw new TypeError('Katalogdaten sind nicht serialisierbar.');
  }
  return `${serialized}\n`;
}
