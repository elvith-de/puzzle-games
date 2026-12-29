import { getGroupStem, isDifficulty, isGridSize } from '../game/catalog';
import { getDailyDayIndex } from '../game/daily';
import {
  createGameProgressSnapshot,
  restoreGameProgress,
} from '../game/progress';
import type { GameProgressSnapshot } from '../game/progress';
import type { GridSize, Puzzle } from '../game/types';
import { PersistenceError } from './errors';
import type { FreeGameSettings, ThemePreference } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(detail: string): never {
  throw new PersistenceError(`Ungültige lokale Daten: ${detail}`);
}

function assertKeys(
  record: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[] = [],
): void {
  for (const key of required) {
    if (!Object.hasOwn(record, key)) {
      fail(`Feld ${key} fehlt.`);
    }
  }
  const allowed = new Set([...required, ...optional]);
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      fail(`Unerwartetes Feld ${key}.`);
    }
  }
}

function assertVersion(record: Record<string, unknown>, version: number): void {
  if (record.version !== version) {
    fail(`Version ${String(record.version)} wird nicht unterstützt.`);
  }
}

export function assertProgressKey(key: string): void {
  if (key === 'free') {
    return;
  }
  if (!/^daily:\d{4}-\d{2}-\d{2}$/.test(key)) {
    fail(`Ungültiger Fortschrittsschlüssel ${key}.`);
  }
  try {
    getDailyDayIndex(key.slice('daily:'.length));
  } catch {
    fail(`Ungültiges Tagesdatum in ${key}.`);
  }
}

export function parseThemePreference(value: unknown): ThemePreference | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    fail('Theme-Eintrag ist kein Objekt.');
  }
  assertKeys(value, ['key', 'version', 'preference']);
  if (value.key !== 'theme') {
    fail('Theme-Schlüssel ist ungültig.');
  }
  assertVersion(value, 1);
  if (value.preference !== 'system' && value.preference !== 'light' && value.preference !== 'dark') {
    fail('Theme-Präferenz ist ungültig.');
  }
  return value.preference;
}

export function parseFreeGameSettings(value: unknown): FreeGameSettings | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    fail('Free-Game-Einstellungen sind kein Objekt.');
  }
  assertKeys(value, ['key', 'version', 'format', 'difficulty', 'puzzleId']);
  if (value.key !== 'free') {
    fail('Free-Game-Schlüssel ist ungültig.');
  }
  assertVersion(value, 1);
  if (!isDifficulty(value.difficulty) || typeof value.format !== 'string') {
    fail('Format oder Schwierigkeit ist ungültig.');
  }
  const match = /^(\d+)x(\d+)$/.exec(value.format);
  const rows = Number(match?.[1]);
  const columns = Number(match?.[2]);
  if (!match || !isGridSize(rows) || !isGridSize(columns)) {
    fail(`Format ${value.format} ist ungültig.`);
  }
  const format = { rows: rows as GridSize, columns: columns as GridSize };
  const stem = getGroupStem(format, value.difficulty);
  if (typeof value.puzzleId !== 'string' || !new RegExp(`^${stem}-0[0-9]$`).test(value.puzzleId)) {
    fail('Die gespeicherte Puzzle-ID passt nicht zu Format und Schwierigkeit.');
  }
  return { format, difficulty: value.difficulty, puzzleId: value.puzzleId };
}

export function isLegacyProgressRecord(value: unknown): boolean {
  return isRecord(value) && value.version === 0;
}

export function parseProgress(
  value: unknown,
  key: string,
  puzzle: Puzzle,
): GameProgressSnapshot | undefined {
  assertProgressKey(key);
  if (value === undefined) {
    return undefined;
  }
  if (!isRecord(value)) {
    fail(`Fortschritt ${key} ist kein Objekt.`);
  }
  if (value.key !== key) {
    fail(`Fortschrittsschlüssel ${String(value.key)} passt nicht zu ${key}.`);
  }

  let candidate: GameProgressSnapshot;
  if (value.version === 0) {
    assertKeys(value, [
      'key',
      'version',
      'puzzleId',
      'cells',
      'history',
      'moves',
      'hints',
      'elapsed',
      'completed',
      'updatedAt',
    ]);
    candidate = {
      version: 1,
      puzzleId: value.puzzleId as string,
      cells: value.cells as GameProgressSnapshot['cells'],
      history: value.history as GameProgressSnapshot['history'],
      moveCount: value.moves as number,
      hintCount: value.hints as number,
      elapsedMilliseconds: value.elapsed as number,
      completed: value.completed as boolean,
      updatedAt: value.updatedAt as string,
    };
  } else {
    assertVersion(value, 1);
    assertKeys(
      value,
      [
        'key',
        'version',
        'puzzleId',
        'cells',
        'history',
        'moveCount',
        'hintCount',
        'elapsedMilliseconds',
        'completed',
        'updatedAt',
      ],
      ['lastInput', 'completedAt'],
    );
    candidate = value as unknown as GameProgressSnapshot;
  }

  try {
    const restored = restoreGameProgress(puzzle, candidate);
    return createGameProgressSnapshot(
      restored.state,
      candidate.elapsedMilliseconds,
      restored.lastInput,
      Date.parse(candidate.updatedAt),
      candidate.completedAt,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unbekannter Validierungsfehler.';
    throw new PersistenceError(`Lokaler Spielstand ${key}: ${message}`);
  }
}
