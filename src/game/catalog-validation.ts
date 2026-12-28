import {
  CATALOG_VERSION,
  getGroupStem,
  getPuzzleId,
  isDifficulty,
  isGridSize,
} from './catalog';
import { CatalogEmptyError, CatalogLoadError } from './catalog-errors';
import type { CatalogGroup, CatalogIndex } from './catalog';
import type { CellValue, GridFormat, Puzzle } from './types';

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(label: string, message: string): never {
  throw new CatalogLoadError(`${label}: ${message}`);
}

function assertOnlyKeys(value: JsonRecord, allowed: readonly string[], label: string): void {
  const extra = Object.keys(value).filter((key) => !allowed.includes(key));
  if (extra.length > 0) {
    fail(label, `Unerlaubte Felder: ${extra.join(', ')}.`);
  }
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

function parseGroup(value: unknown, index: number): CatalogGroup {
  const label = `index.json Gruppe[${index}]`;
  if (!isRecord(value)) {
    fail(label, 'Erwartet wird ein JSON-Objekt.');
  }
  assertOnlyKeys(value, ['rows', 'columns', 'difficulty', 'file', 'count'], label);
  if (!isGridSize(value.rows) || !isGridSize(value.columns) || !isDifficulty(value.difficulty)) {
    fail(label, 'Format oder Schwierigkeit ist ungültig.');
  }

  const format: GridFormat = { rows: value.rows, columns: value.columns };
  const expectedFile = `${getGroupStem(format, value.difficulty)}.json`;
  if (value.file !== expectedFile) {
    fail(label, `file muss ${expectedFile} sein.`);
  }
  if (!isPositiveInteger(value.count)) {
    fail(label, 'count muss eine positive ganze Zahl sein.');
  }

  return {
    rows: value.rows,
    columns: value.columns,
    difficulty: value.difficulty,
    file: value.file,
    count: value.count,
  };
}

export function parseCatalogIndex(value: unknown): CatalogIndex {
  if (!isRecord(value)) {
    fail('index.json', 'Erwartet wird ein JSON-Objekt.');
  }
  assertOnlyKeys(value, ['version', 'puzzleCount', 'groups'], 'index.json');
  if (value.version !== CATALOG_VERSION) {
    fail('index.json', `version muss ${CATALOG_VERSION} sein.`);
  }
  if (!isPositiveInteger(value.puzzleCount)) {
    fail('index.json', 'puzzleCount muss eine positive ganze Zahl sein.');
  }
  if (!Array.isArray(value.groups) || value.groups.length === 0) {
    fail('index.json', 'groups muss ein nicht leeres Array sein.');
  }

  const groups = value.groups.map(parseGroup);
  const total = groups.reduce((sum, group) => sum + group.count, 0);
  if (value.puzzleCount !== total) {
    fail('index.json', `puzzleCount ${value.puzzleCount} passt nicht zu ${total}.`);
  }

  const files = new Set<string>();
  const combinations = new Set<string>();
  for (const group of groups) {
    if (files.has(group.file)) {
      fail('index.json', `Doppelte Gruppendatei: ${group.file}.`);
    }
    const combination = `${group.rows}x${group.columns}:${group.difficulty}`;
    if (combinations.has(combination)) {
      fail('index.json', `Doppelte Format-/Schwierigkeitskombination: ${combination}.`);
    }
    files.add(group.file);
    combinations.add(combination);
  }

  return { version: value.version, puzzleCount: value.puzzleCount, groups };
}

function isCellValue(value: unknown): value is CellValue {
  return value === 'empty' || value === 'caterpillar' || value === 'butterfly';
}

export function parsePuzzleGroup(value: unknown, group: CatalogGroup): readonly Puzzle[] {
  if (!Array.isArray(value)) {
    fail(group.file, 'Erwartet wird ein JSON-Array.');
  }
  if (value.length === 0) {
    throw new CatalogEmptyError(`${group.file}: Keine Rätsel vorhanden.`);
  }
  if (value.length !== group.count) {
    fail(group.file, `Erwartet ${group.count} Rätsel, erhalten ${value.length}.`);
  }

  const format: GridFormat = { rows: group.rows, columns: group.columns };
  const stem = getGroupStem(format, group.difficulty);
  const ids = new Set<string>();
  const signatures = new Set<string>();

  return value.map((entry, index) => {
    const label = `${group.file}[${index}]`;
    if (!isRecord(entry)) {
      fail(label, 'Erwartet wird ein JSON-Objekt.');
    }
    assertOnlyKeys(entry, ['id', 'rows', 'columns', 'difficulty', 'initialCells'], label);

    const expectedId = getPuzzleId(stem, index);
    if (entry.id !== expectedId) {
      fail(label, `id muss ${expectedId} sein.`);
    }
    if (ids.has(entry.id)) {
      fail(label, `Doppelte Puzzle-ID: ${entry.id}.`);
    }
    ids.add(entry.id);

    if (entry.rows !== group.rows || entry.columns !== group.columns) {
      fail(label, 'Format passt nicht zur Gruppe.');
    }
    if (entry.difficulty !== group.difficulty) {
      fail(label, 'Schwierigkeit passt nicht zur Gruppe.');
    }
    if (!Array.isArray(entry.initialCells) || entry.initialCells.length !== group.rows * group.columns) {
      fail(label, 'initialCells hat die falsche Länge.');
    }
    if (!entry.initialCells.every(isCellValue)) {
      fail(label, 'initialCells enthält einen ungültigen Zellwert.');
    }

    const signature = entry.initialCells.join('|');
    if (signatures.has(signature)) {
      fail(label, 'Doppeltes Rätsel innerhalb der Gruppe.');
    }
    signatures.add(signature);

    const puzzle: Puzzle = {
      id: entry.id,
      rows: group.rows,
      columns: group.columns,
      difficulty: group.difficulty,
      initialCells: [...entry.initialCells],
    };
    return puzzle;
  });
}
