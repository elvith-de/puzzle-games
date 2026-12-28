import type { CatalogIndex } from './catalog';
import { CatalogEmptyError, CatalogLoadError } from './catalog-errors';
import { parseCatalogIndex, parsePuzzleGroup } from './catalog-validation';
import type { Difficulty, GridFormat, Puzzle } from './types';

export { CatalogEmptyError, CatalogLoadError } from './catalog-errors';

export interface FetchResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

export type FetchLike = (input: string) => Promise<FetchResponse>;

export interface CatalogLoader {
  getIndex: () => Promise<CatalogIndex>;
  loadGroup: (format: GridFormat, difficulty: Difficulty) => Promise<readonly Puzzle[]>;
}

export interface CatalogLoaderOptions {
  baseUrl?: string;
  fetch?: FetchLike;
}

export function createCatalogLoader(options: CatalogLoaderOptions = {}): CatalogLoader {
  const baseUrl = (options.baseUrl ?? './catalog').replace(/\/+$/, '');
  const fetchImpl = options.fetch ?? ((input: string) => globalThis.fetch(input));
  const groupPromises = new Map<string, Promise<readonly Puzzle[]>>();
  let indexPromise: Promise<CatalogIndex> | undefined;

  async function fetchJson(path: string): Promise<unknown> {
    let response: FetchResponse;
    try {
      response = await fetchImpl(`${baseUrl}/${path}`);
    } catch {
      throw new CatalogLoadError(`Katalogdatei ${path} konnte nicht geladen werden.`);
    }
    if (!response.ok) {
      throw new CatalogLoadError(`Katalogdatei ${path}: HTTP ${response.status}.`);
    }
    try {
      return await response.json();
    } catch {
      throw new CatalogLoadError(`Katalogdatei ${path} enthält ungültiges JSON.`);
    }
  }

  function getIndex(): Promise<CatalogIndex> {
    if (!indexPromise) {
      indexPromise = fetchJson('index.json')
        .then(parseCatalogIndex)
        .catch((error: unknown) => {
          indexPromise = undefined;
          throw error;
        });
    }
    return indexPromise;
  }

  async function loadGroup(
    format: GridFormat,
    difficulty: Difficulty,
  ): Promise<readonly Puzzle[]> {
    const index = await getIndex();
    const group = index.groups.find(
      (candidate) =>
        candidate.rows === format.rows &&
        candidate.columns === format.columns &&
        candidate.difficulty === difficulty,
    );
    if (!group) {
      throw new CatalogEmptyError(
        `Keine Rätsel für ${format.rows}×${format.columns}, ${difficulty} gefunden.`,
      );
    }

    let promise = groupPromises.get(group.file);
    if (!promise) {
      promise = fetchJson(group.file)
        .then((value) => parsePuzzleGroup(value, group))
        .catch((error: unknown) => {
          groupPromises.delete(group.file);
          throw error;
        });
      groupPromises.set(group.file, promise);
    }
    return promise;
  }

  return { getIndex, loadGroup };
}
