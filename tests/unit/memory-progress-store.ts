import type { GameProgressSnapshot } from '../../src/game/progress';
import type { Puzzle } from '../../src/game/types';
import { PersistenceError } from '../../src/persistence/errors';
import type {
  FreeGameSettings,
  ProgressStore,
  ThemePreference,
} from '../../src/persistence/types';
import {
  assertProgressKey,
  isLegacyProgressRecord,
  parseFreeGameSettings,
  parseProgress,
  parseThemePreference,
} from '../../src/persistence/validation';

function clone<T>(value: T): T {
  return structuredClone(value);
}

export class MemoryProgressStore implements ProgressStore {
  readonly settings = new Map<string, unknown>();
  readonly progress = new Map<string, unknown>();

  async getThemePreference(): Promise<ThemePreference | undefined> {
    return parseThemePreference(clone(this.settings.get('theme')));
  }

  async saveThemePreference(preference: ThemePreference): Promise<void> {
    const record = { key: 'theme', version: 1, preference };
    parseThemePreference(record);
    this.settings.set('theme', clone(record));
  }

  async getFreeGameSettings(): Promise<FreeGameSettings | undefined> {
    return parseFreeGameSettings(clone(this.settings.get('free')));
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
    this.settings.set('free', clone(record));
  }

  async getProgress(key: string, puzzle: Puzzle): Promise<GameProgressSnapshot | undefined> {
    const record = clone(this.progress.get(key));
    const legacy = isLegacyProgressRecord(record);
    const progress = parseProgress(record, key, puzzle);
    if (legacy && progress) {
      this.progress.set(key, clone({ ...progress, key }));
    }
    return clone(progress);
  }

  async saveProgress(key: string, progress: GameProgressSnapshot): Promise<void> {
    assertProgressKey(key);
    if (progress.version !== 1) {
      throw new PersistenceError('Ungültige lokale Daten: Progress-Version wird nicht unterstützt.');
    }
    this.progress.set(key, clone({ ...progress, key }));
  }
}
