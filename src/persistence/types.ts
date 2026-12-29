import type { GameProgressSnapshot } from '../game/progress';
import type { ThemePreference } from '../game/settings';
import type { Difficulty, GridFormat, Puzzle } from '../game/types';

export type { ThemePreference } from '../game/settings';

export interface FreeGameSettings {
  format: GridFormat;
  difficulty: Difficulty;
  puzzleId: string;
}

export interface ProgressStore {
  getThemePreference: () => Promise<ThemePreference | undefined>;
  saveThemePreference: (preference: ThemePreference) => Promise<void>;
  getFreeGameSettings: () => Promise<FreeGameSettings | undefined>;
  saveFreeGameSettings: (settings: FreeGameSettings) => Promise<void>;
  getProgress: (key: string, puzzle: Puzzle) => Promise<GameProgressSnapshot | undefined>;
  saveProgress: (key: string, progress: GameProgressSnapshot) => Promise<void>;
}
