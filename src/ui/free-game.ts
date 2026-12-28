import { CATALOG_DIFFICULTIES, isDifficulty } from '../game/catalog';
import { CatalogEmptyError } from '../game/catalog-errors';
import type { CatalogLoader } from '../game/catalog-loader';
import { selectPuzzle } from '../game/random-selection';
import type { Difficulty } from '../game/types';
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
  random?: () => number;
  createController?: GameControllerFactory;
}

export interface FreeGameController {
  start: () => Promise<void>;
  destroy: () => void;
}

function parseDifficulty(value: string): Difficulty {
  if (!isDifficulty(value)) {
    throw new RangeError(`Unbekannte Schwierigkeit: ${value}`);
  }
  return value;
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
  } = options;
  const random = options.random ?? Math.random;
  const createController = options.createController ?? createGameController;
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const lastPlayed = new Map<string, string>();
  let gameController: GameController | undefined;
  let requestId = 0;
  let destroyed = false;

  difficultySelect.replaceChildren();
  for (const difficulty of CATALOG_DIFFICULTIES) {
    const option = document.createElement('option');
    option.value = difficulty;
    option.textContent = difficulty[0].toUpperCase() + difficulty.slice(1);
    difficultySelect.append(option);
  }

  async function start(): Promise<void> {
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
      const format = parseFormat(formatSelect.value);
      const difficulty = parseDifficulty(difficultySelect.value);
      const puzzles = await loader.loadGroup(format, difficulty);
      if (destroyed || currentRequest !== requestId) {
        return;
      }

      const key = `${format.rows}x${format.columns}:${difficulty}`;
      const puzzle = selectPuzzle(puzzles, random, lastPlayed.get(key));
      gameController = createController({ container, status, puzzle, controls: options.controls });
      lastPlayed.set(key, puzzle.id);
    } catch (error) {
      if (destroyed || currentRequest !== requestId) {
        return;
      }

      container.replaceChildren();
      if (error instanceof CatalogEmptyError) {
        status.dataset.kind = 'empty';
        status.textContent = error.message;
      } else {
        status.dataset.kind = 'error';
        const message = error instanceof Error ? error.message : 'Unbekannter Fehler.';
        status.textContent = `Katalogfehler: ${message}`;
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
