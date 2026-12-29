import type { GameProgressSnapshot } from '../game/progress';
import type { Puzzle } from '../game/types';
import { PersistenceError } from './errors';
import type {
  FreeGameSettings,
  ProgressStore,
  ThemePreference,
} from './types';
import {
  assertProgressKey,
  isLegacyProgressRecord,
  parseFreeGameSettings,
  parseProgress,
  parseThemePreference,
} from './validation';

export const PERSISTENCE_DATABASE_NAME = 'puzzle-games';
export const PERSISTENCE_DATABASE_VERSION = 1;

export function migratePersistenceDatabase(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion >= PERSISTENCE_DATABASE_VERSION) {
    return;
  }
  if (!db.objectStoreNames.contains('settings')) {
    db.createObjectStore('settings', { keyPath: 'key' });
  }
  if (!db.objectStoreNames.contains('progress')) {
    db.createObjectStore('progress', { keyPath: 'key' });
  }
}

export function openPersistenceDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(PERSISTENCE_DATABASE_NAME, PERSISTENCE_DATABASE_VERSION);
    } catch {
      reject(new PersistenceError('IndexedDB konnte nicht geöffnet werden.'));
      return;
    }

    request.onupgradeneeded = (event) => {
      try {
        migratePersistenceDatabase(request.result, event.oldVersion);
      } catch {
        request.transaction?.abort();
        reject(new PersistenceError('Das lokale Datenbankschema konnte nicht migriert werden.'));
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => {
      reject(new PersistenceError('IndexedDB konnte nicht geöffnet werden.'));
    };
    request.onblocked = () => {
      reject(new PersistenceError('IndexedDB wurde durch eine andere Verbindung blockiert.'));
    };
  });
}

function readRecord(db: IDBDatabase, storeName: string, key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, 'readonly');
      const request = transaction.objectStore(storeName).get(key);
      request.onsuccess = () => resolve(request.result as unknown);
      request.onerror = () => {
        reject(new PersistenceError('Lokale Daten konnten nicht gelesen werden.'));
      };
    } catch {
      reject(new PersistenceError('Lokale Daten konnten nicht gelesen werden.'));
    }
  });
}

function writeRecord(db: IDBDatabase, storeName: string, record: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      const transaction = db.transaction(storeName, 'readwrite');
      const request = transaction.objectStore(storeName).put(record);
      request.onerror = () => {
        reject(new PersistenceError('Lokale Daten konnten nicht gespeichert werden.'));
      };
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => {
        reject(new PersistenceError('Lokale Daten konnten nicht gespeichert werden.'));
      };
    } catch {
      reject(new PersistenceError('Lokale Daten konnten nicht gespeichert werden.'));
    }
  });
}

export interface IndexedDbProgressStoreOptions {
  factory?: IDBFactory;
}

export class IndexedDbProgressStore implements ProgressStore {
  private readonly factory: IDBFactory | undefined;
  private database: Promise<IDBDatabase> | undefined;

  constructor(options: IndexedDbProgressStoreOptions = {}) {
    this.factory = options.factory ?? globalThis.indexedDB;
  }

  private getDatabase(): Promise<IDBDatabase> {
    if (!this.factory) {
      return Promise.reject(
        new PersistenceError('IndexedDB ist in diesem Browser nicht verfügbar.'),
      );
    }
    this.database ??= openPersistenceDatabase(this.factory);
    return this.database;
  }

  async getThemePreference(): Promise<ThemePreference | undefined> {
    const db = await this.getDatabase();
    return parseThemePreference(await readRecord(db, 'settings', 'theme'));
  }

  async saveThemePreference(preference: ThemePreference): Promise<void> {
    const record = { key: 'theme', version: 1, preference };
    parseThemePreference(record);
    const db = await this.getDatabase();
    await writeRecord(db, 'settings', record);
  }

  async getFreeGameSettings(): Promise<FreeGameSettings | undefined> {
    const db = await this.getDatabase();
    return parseFreeGameSettings(await readRecord(db, 'settings', 'free'));
  }

  async saveFreeGameSettings(settings: FreeGameSettings): Promise<void> {
    const record = {
      key: 'free',
      version: 1,
      format: `${settings.format.rows}x${settings.format.columns}`,
      difficulty: settings.difficulty,
      puzzleId: settings.puzzleId,
    };
    parseFreeGameSettings(record);
    const db = await this.getDatabase();
    await writeRecord(db, 'settings', record);
  }

  async getProgress(key: string, puzzle: Puzzle): Promise<GameProgressSnapshot | undefined> {
    const db = await this.getDatabase();
    const record = await readRecord(db, 'progress', key);
    const legacy = isLegacyProgressRecord(record);
    const progress = parseProgress(record, key, puzzle);
    if (legacy && progress) {
      await writeRecord(db, 'progress', { ...progress, key });
    }
    return progress;
  }

  async saveProgress(key: string, progress: GameProgressSnapshot): Promise<void> {
    assertProgressKey(key);
    if (progress.version !== 1) {
      throw new PersistenceError('Ungültige lokale Daten: Progress-Version wird nicht unterstützt.');
    }
    const db = await this.getDatabase();
    await writeRecord(db, 'progress', { ...progress, key });
  }
}
