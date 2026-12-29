import { CATALOG_DIFFICULTIES, isDifficulty } from '../game/catalog';
import { CatalogEmptyError } from '../game/catalog-errors';
import type { CatalogLoader } from '../game/catalog-loader';
import type { GameProgressSnapshot } from '../game/progress';
import { selectPuzzle } from '../game/random-selection';
import type { Difficulty } from '../game/types';
import { PersistenceError } from '../persistence/errors';
import type { ProgressStore } from '../persistence/types';
import { createGameController } from './game-controller';
import type {
  GameController,
  GameControllerControls,
  GameControllerOptions,
} from './game-controller';
import { parseFormat } from './grid';

export type GameControllerFactory = (options: GameControllerOptions) => GameController;

export interface FreeGameControllerOptions {
  formatSelect: HTMLSelectElement;
  difficultySelect: HTMLSelectElement;
  startButton: HTMLButtonElement;
  container: HTMLElement;
  status: HTMLElement;
  controls?: GameControllerControls;
  loader: Pick<CatalogLoader, 'loadGroup'>;
  store?: Pick<
    ProgressStore,
    'getFreeGameSettings' | 'saveFreeGameSettings' | 'getProgress' | 'saveProgress'
  >;
  random?: () => number;
  now?: () => number;
  onPersistenceError?: (error: unknown) => void;
  createController?: GameControllerFactory;
}

export interface FreeGameController {
  start: (resume?: boolean) => Promise<void>;
  destroy: () => void;
}

function parseDifficulty(value: string): Difficulty {
  if (!isDifficulty(value)) {
    throw new RangeError(`Unbekannte Schwierigkeit: ${value}`);
  }
  return value;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unbekannter Fehler.';
}

export function createFreeGameController(
  options: FreeGameControllerOptions,
): FreeGameController {
  const {
    formatSelect,
    difficultySelect,
    startButton,
    container,
    status,
    loader,
    store,
  } = options;
  const random = options.random ?? Math.random;
  const createController = options.createController ?? createGameController;
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const lastPlayed = new Map<string, string>();
  let gameController: GameController | undefined;
  let requestId = 0;
  let destroyed = false;

  function reportPersistenceError(error: unknown): void {
    if (!destroyed) {
      options.onPersistenceError?.(error);
    }
  }

  difficultySelect.replaceChildren();
  for (const difficulty of CATALOG_DIFFICULTIES) {
    const option = document.createElement('option');
    option.value = difficulty;
    option.textContent = difficulty[0].toUpperCase() + difficulty.slice(1);
    difficultySelect.append(option);
  }

  async function start(resume = false): Promise<void> {
    if (destroyed) {
      return;
    }

    const currentRequest = ++requestId;
    gameController?.destroy();
    gameController = undefined;
    container.replaceChildren();
    startButton.disabled = true;
    status.dataset.kind = 'loading';
    status.textContent = 'Rätsel wird geladen …';

    try {
      let format = parseFormat(formatSelect.value);
      let difficulty = parseDifficulty(difficultySelect.value);
      let requestedPuzzleId: string | undefined;
      if (resume && store) {
        const settings = await store.getFreeGameSettings();
        if (destroyed || currentRequest !== requestId) {
          return;
        }
        if (settings) {
          format = settings.format;
          difficulty = settings.difficulty;
          requestedPuzzleId = settings.puzzleId;
          formatSelect.value = `${format.rows}x${format.columns}`;
          difficultySelect.value = difficulty;
        }
      }

      const puzzles = await loader.loadGroup(format, difficulty);
      if (destroyed || currentRequest !== requestId) {
        return;
      }

      const key = `${format.rows}x${format.columns}:${difficulty}`;
      let puzzle = requestedPuzzleId
        ? puzzles.find((candidate) => candidate.id === requestedPuzzleId)
        : selectPuzzle(puzzles, random, lastPlayed.get(key));
      if (!puzzle) {
        throw new CatalogEmptyError(
          `Gespeichertes Rätsel ${String(requestedPuzzleId)} wurde im Katalog nicht gefunden.`,
        );
      }

      let initialProgress: GameProgressSnapshot | undefined;
      if (resume && store && requestedPuzzleId) {
        initialProgress = await store.getProgress('free', puzzle);
        if (destroyed || currentRequest !== requestId) {
          return;
        }
      }

      lastPlayed.set(key, puzzle.id);
      if (store) {
        void store
          .saveFreeGameSettings({ format, difficulty, puzzleId: puzzle.id })
          .catch(reportPersistenceError);
      }
      gameController = createController({
        container,
        status,
        puzzle,
        initialProgress,
        onProgress: store
          ? (progress) => {
              void store.saveProgress('free', progress).catch(reportPersistenceError);
            }
          : undefined,
        controls: options.controls,
        now: options.now,
      });
    } catch (error) {
      if (destroyed || currentRequest !== requestId) {
        return;
      }

      container.replaceChildren();
      if (error instanceof CatalogEmptyError) {
        status.dataset.kind = 'empty';
        status.textContent = error.message;
      } else if (error instanceof PersistenceError) {
        status.dataset.kind = 'error';
        status.textContent = `Speicherfehler: ${getErrorMessage(error)}`;
      } else {
        status.dataset.kind = 'error';
        status.textContent = `Katalogfehler: ${getErrorMessage(error)}`;
      }
    } finally {
      if (!destroyed && currentRequest === requestId) {
        startButton.disabled = false;
      }
    }
  }

  function handleSelectionChange(): void {
    requestId += 1;
    gameController?.destroy();
    gameController = undefined;
    container.replaceChildren();
    startButton.disabled = false;
    status.dataset.kind = 'default';
    status.textContent = 'Auswahl geändert. Bitte „Rätsel starten“ wählen.';
  }

  function handleStart(): void {
    void start();
  }

  startButton.addEventListener('click', handleStart);
  formatSelect.addEventListener('change', handleSelectionChange);
  difficultySelect.addEventListener('change', handleSelectionChange);

  return {
    start,
    destroy: () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      requestId += 1;
      gameController?.destroy();
      gameController = undefined;
      container.replaceChildren();
      delete container.dataset.complete;
      status.textContent = '';
      delete status.dataset.kind;
      startButton.disabled = true;
      startButton.removeEventListener('click', handleStart);
      formatSelect.removeEventListener('change', handleSelectionChange);
      difficultySelect.removeEventListener('change', handleSelectionChange);
    },
  };
}
