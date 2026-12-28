import type { GridFormat } from '../src/game/types';

export {
  CATALOG_DIFFICULTIES,
  CATALOG_VERSION,
  getGroupStem,
  getPuzzleId,
} from '../src/game/catalog';
export type { CatalogGroup, CatalogIndex } from '../src/game/catalog';

export interface CatalogOptions {
  formats?: readonly GridFormat[];
  puzzlesPerGroup?: number;
  seedPrefix?: string;
}

export interface CatalogFile {
  path: string;
  content: string;
}

export function serializeCatalog(value: unknown): string {
  const serialized = JSON.stringify(value, null, 2);
  if (serialized === undefined) {
    throw new TypeError('Katalogdaten sind nicht serialisierbar.');
  }
  return `${serialized}\n`;
}
