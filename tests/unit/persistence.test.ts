import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGameProgressSnapshot } from '../../src/game/progress';
import { createGameState, playCell } from '../../src/game/state';
import type { CellValue, Puzzle } from '../../src/game/types';
import { PersistenceError } from '../../src/persistence/errors';
import {
  IndexedDbProgressStore,
  migratePersistenceDatabase,
  PERSISTENCE_DATABASE_NAME,
  PERSISTENCE_DATABASE_VERSION,
} from '../../src/persistence/indexed-db';
import { FakeDatabase, FakeIndexedDbFactory } from './fake-indexed-db';

function createPuzzle(): Puzzle {
  return {
    id: 'r06-c06-leicht-00',
    rows: 6,
    columns: 6,
    difficulty: 'leicht',
    initialCells: Array<CellValue>(36).fill('empty'),
  };
}

function createSnapshot(puzzle: Puzzle) {
  let state = playCell(createGameState(puzzle), 1);
  state = playCell(state, 1, { groupWithPrevious: true });
  return createGameProgressSnapshot(
    state,
    1234,
    { index: 1, timestamp: 500 },
    1000,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('IndexedDB-Persistenz', () => {
  it('öffnet Schema 1 und lädt Einstellungen und Fortschritt über eine neue Verbindung', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const factory = new FakeIndexedDbFactory();
    const store = new IndexedDbProgressStore({ factory: factory.asFactory() });
    const puzzle = createPuzzle();
    const snapshot = createSnapshot(puzzle);

    await store.saveThemePreference('dark');
    await store.saveFreeGameSettings({
      format: { rows: 6, columns: 6 },
      difficulty: 'leicht',
      puzzleId: puzzle.id,
    });
    await store.saveProgress('free', snapshot);

    expect(factory.openCalls[0]).toEqual({
      name: PERSISTENCE_DATABASE_NAME,
      version: PERSISTENCE_DATABASE_VERSION,
    });
    const db = factory.getDatabase(PERSISTENCE_DATABASE_NAME);
    expect(db.version).toBe(1);
    expect(db.stores.get('settings')?.keyPath).toBe('key');
    expect(db.stores.get('progress')?.keyPath).toBe('key');

    const reloaded = new IndexedDbProgressStore({ factory: factory.asFactory() });
    expect(await reloaded.getThemePreference()).toBe('dark');
    expect(await reloaded.getFreeGameSettings()).toEqual({
      format: { rows: 6, columns: 6 },
      difficulty: 'leicht',
      puzzleId: puzzle.id,
    });
    expect(await reloaded.getProgress('free', puzzle)).toMatchObject({
      version: 1,
      puzzleId: puzzle.id,
      moveCount: 1,
      elapsedMilliseconds: 1234,
      lastInput: { index: 1, timestamp: 500 },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('migriert Legacy-Progress von Version 0 und schreibt Version 1 zurück', async () => {
    const factory = new FakeIndexedDbFactory();
    const store = new IndexedDbProgressStore({ factory: factory.asFactory() });
    const puzzle = createPuzzle();
    const snapshot = createSnapshot(puzzle);
    await store.getThemePreference();
    const db = factory.getDatabase(PERSISTENCE_DATABASE_NAME);
    db.seed('progress', 'free', {
      key: 'free',
      version: 0,
      puzzleId: snapshot.puzzleId,
      cells: snapshot.cells,
      history: snapshot.history,
      moves: snapshot.moveCount,
      hints: snapshot.hintCount,
      elapsed: snapshot.elapsedMilliseconds,
      completed: snapshot.completed,
      updatedAt: snapshot.updatedAt,
    });

    const migrated = await store.getProgress('free', puzzle);

    expect(migrated).toMatchObject({
      version: 1,
      moveCount: 1,
      hintCount: 0,
      elapsedMilliseconds: 1234,
    });
    expect(migrated?.lastInput).toBeUndefined();
    const raw = db.getRaw('progress', 'free') as Record<string, unknown>;
    expect(raw).toMatchObject({
      key: 'free',
      version: 1,
      moveCount: 1,
      elapsedMilliseconds: 1234,
    });
    expect(raw.moves).toBeUndefined();
    expect(raw.hints).toBeUndefined();
    expect(raw.elapsed).toBeUndefined();
  });

  it('überschreibt korrupte oder unbekannte Datensätze nicht stillschweigend', async () => {
    const factory = new FakeIndexedDbFactory();
    const store = new IndexedDbProgressStore({ factory: factory.asFactory() });
    const puzzle = createPuzzle();
    const snapshot = createSnapshot(puzzle);
    await store.getThemePreference();
    const db = factory.getDatabase(PERSISTENCE_DATABASE_NAME);
    db.seed('progress', 'free', { ...snapshot, key: 'free', moveCount: 99 });

    await expect(store.getProgress('free', puzzle)).rejects.toThrow(
      /Zugzahl und Historie/,
    );
    expect((db.getRaw('progress', 'free') as Record<string, unknown>).moveCount).toBe(99);

    db.seed('progress', 'free', { ...snapshot, key: 'free', version: 2 });
    await expect(store.getProgress('free', puzzle)).rejects.toThrow(PersistenceError);
    expect((db.getRaw('progress', 'free') as Record<string, unknown>).version).toBe(2);
  });

  it('ergänzt beim Datenbank-Upgrade fehlende Stores ohne vorhandene Daten zu löschen', () => {
    const db = new FakeDatabase(PERSISTENCE_DATABASE_NAME, 0);
    db.createObjectStore('settings', { keyPath: 'key' });
    db.seed('settings', 'theme', { key: 'theme', version: 1, preference: 'dark' });

    migratePersistenceDatabase(db as unknown as IDBDatabase, 0);

    expect(db.stores.has('settings')).toBe(true);
    expect(db.stores.has('progress')).toBe(true);
    expect(db.getRaw('settings', 'theme')).toMatchObject({ preference: 'dark' });
  });

  it('meldet fehlende IndexedDB und eine neuere Datenbankversion verständlich', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const unavailable = new IndexedDbProgressStore();
    await expect(unavailable.getThemePreference()).rejects.toThrow(
      'IndexedDB ist in diesem Browser nicht verfügbar.',
    );

    const factory = new FakeIndexedDbFactory();
    factory.databases.set(PERSISTENCE_DATABASE_NAME, new FakeDatabase(PERSISTENCE_DATABASE_NAME, 2));
    const newer = new IndexedDbProgressStore({ factory: factory.asFactory() });
    await expect(newer.getThemePreference()).rejects.toThrow(
      'IndexedDB konnte nicht geöffnet werden.',
    );
  });
});
