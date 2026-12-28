import { CELL_SYMBOLS, GRID_SIZES } from '../src/game/types';
import type { CellSymbol, Difficulty, GridFormat } from '../src/game/types';
import {
  CATALOG_DIFFICULTIES,
  CATALOG_VERSION,
  getGroupStem,
  getPuzzleId,
} from './catalog-types';
import type { CatalogFile } from './catalog-types';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isGridSize(value: unknown): value is GridFormat['rows'] {
  return typeof value === 'number' && (GRID_SIZES as readonly number[]).includes(value);
}

function isDifficulty(value: unknown): value is Difficulty {
  return (
    typeof value === 'string' && (CATALOG_DIFFICULTIES as readonly string[]).includes(value)
  );
}

function isCellSymbol(value: unknown): value is CellSymbol {
  return typeof value === 'string' && (CELL_SYMBOLS as readonly string[]).includes(value);
}

function hasOnlyKeys(value: JsonRecord, allowed: readonly string[]): string[] {
  return Object.keys(value).filter((key) => !allowed.includes(key));
}

export function validateCatalogFiles(files: readonly CatalogFile[]): string[] {
  const errors: string[] = [];
  const byPath = new Map<string, CatalogFile>();

  for (const file of files) {
    if (byPath.has(file.path)) {
      errors.push(`${file.path}: Datei ist doppelt vorhanden.`);
    } else {
      byPath.set(file.path, file);
    }
  }

  const readJson = (path: string): unknown => {
    const file = byPath.get(path);
    if (!file) {
      errors.push(`${path}: Datei fehlt.`);
      return undefined;
    }
    try {
      return JSON.parse(file.content) as unknown;
    } catch {
      errors.push(`${path}: Ungültiges JSON.`);
      return undefined;
    }
  };

  const index = readJson('index.json');
  if (!isRecord(index)) {
    if (index !== undefined) {
      errors.push('index.json: Erwartet wird ein JSON-Objekt.');
    }
    return errors;
  }

  const extraIndexKeys = hasOnlyKeys(index, ['version', 'puzzleCount', 'groups']);
  if (extraIndexKeys.length > 0) {
    errors.push(`index.json: Unerlaubte Felder: ${extraIndexKeys.join(', ')}.`);
  }
  if (index.version !== CATALOG_VERSION) {
    errors.push(`index.json: version muss ${CATALOG_VERSION} sein.`);
  }
  if (!Number.isInteger(index.puzzleCount) || (index.puzzleCount as number) < 1) {
    errors.push('index.json: puzzleCount muss eine positive ganze Zahl sein.');
  }
  if (!Array.isArray(index.groups) || index.groups.length === 0) {
    errors.push('index.json: groups muss ein nicht leeres Array sein.');
    return errors;
  }

  const expectedPaths = new Set(['index.json']);
  const puzzleIds = new Set<string>();
  let totalPuzzles = 0;

  for (const [groupIndex, group] of index.groups.entries()) {
    const label = `index.json Gruppe[${groupIndex}]`;
    if (!isRecord(group)) {
      errors.push(`${label}: Erwartet wird ein JSON-Objekt.`);
      continue;
    }

    const extraGroupKeys = hasOnlyKeys(group, ['rows', 'columns', 'difficulty', 'file', 'count']);
    if (extraGroupKeys.length > 0) {
      errors.push(`${label}: Unerlaubte Felder: ${extraGroupKeys.join(', ')}.`);
    }
    if (!isGridSize(group.rows) || !isGridSize(group.columns) || !isDifficulty(group.difficulty)) {
      errors.push(`${label}: Format oder Schwierigkeit ist ungültig.`);
      continue;
    }

    const format: GridFormat = { rows: group.rows, columns: group.columns };
    const stem = getGroupStem(format, group.difficulty);
    const expectedFile = `${stem}.json`;
    expectedPaths.add(expectedFile);

    if (group.file !== expectedFile) {
      errors.push(`${label}: file muss ${expectedFile} sein.`);
    }
    if (!Number.isInteger(group.count) || (group.count as number) < 1) {
      errors.push(`${label}: count muss eine positive ganze Zahl sein.`);
      continue;
    }
    totalPuzzles += group.count as number;

    const puzzles = readJson(expectedFile);
    if (!Array.isArray(puzzles)) {
      if (puzzles !== undefined) {
        errors.push(`${expectedFile}: Erwartet wird ein JSON-Array.`);
      }
      continue;
    }
    if (puzzles.length !== group.count) {
      errors.push(`${expectedFile}: Anzahl passt nicht zu count ${group.count as number}.`);
    }

    const signatures = new Set<string>();
    for (const [puzzleIndex, puzzle] of puzzles.entries()) {
      const puzzleLabel = `${expectedFile}[${puzzleIndex}]`;
      if (!isRecord(puzzle)) {
        errors.push(`${puzzleLabel}: Erwartet wird ein JSON-Objekt.`);
        continue;
      }

      const extraPuzzleKeys = hasOnlyKeys(puzzle, [
        'id',
        'rows',
        'columns',
        'difficulty',
        'initialCells',
      ]);
      if (extraPuzzleKeys.length > 0) {
        errors.push(`${puzzleLabel}: Unerlaubte Felder: ${extraPuzzleKeys.join(', ')}.`);
      }

      const expectedId = getPuzzleId(stem, puzzleIndex);
      if (puzzle.id !== expectedId) {
        errors.push(`${puzzleLabel}: id muss ${expectedId} sein.`);
      }
      if (typeof puzzle.id === 'string') {
        if (puzzleIds.has(puzzle.id)) {
          errors.push(`${puzzleLabel}: Doppelte Puzzle-ID ${puzzle.id}.`);
        } else {
          puzzleIds.add(puzzle.id);
        }
      }
      if (puzzle.rows !== group.rows || puzzle.columns !== group.columns) {
        errors.push(`${puzzleLabel}: Format passt nicht zur Gruppe.`);
      }
      if (puzzle.difficulty !== group.difficulty) {
        errors.push(`${puzzleLabel}: Schwierigkeit passt nicht zur Gruppe.`);
      }
      if (
        !Array.isArray(puzzle.initialCells) ||
        puzzle.initialCells.length !== group.rows * group.columns
      ) {
        errors.push(`${puzzleLabel}: initialCells hat die falsche Länge.`);
        continue;
      }

      for (const value of puzzle.initialCells) {
        if (value !== 'empty' && !isCellSymbol(value)) {
          errors.push(`${puzzleLabel}: Ungültiger Zellwert ${String(value)}.`);
        }
      }
      const signature = puzzle.initialCells.join('|');
      if (signatures.has(signature)) {
        errors.push(`${puzzleLabel}: Doppeltes Rätsel innerhalb der Gruppe.`);
      } else {
        signatures.add(signature);
      }
    }
  }

  if (index.puzzleCount !== totalPuzzles) {
    errors.push(`index.json: puzzleCount ${String(index.puzzleCount)} passt nicht zu ${totalPuzzles}.`);
  }
  for (const path of expectedPaths) {
    if (!byPath.has(path)) {
      errors.push(`${path}: Datei fehlt.`);
    }
  }
  for (const file of files) {
    if (!expectedPaths.has(file.path)) {
      errors.push(`${file.path}: Unerwartete Datei.`);
    }
  }

  return errors;
}
