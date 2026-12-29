import { CatalogEmptyError } from '../game/catalog-errors';
import type { CatalogLoader } from '../game/catalog-loader';
import {
  DAILY_TIME_ZONE,
  getDailySelection,
  getMillisecondsUntilNextBerlinDay,
} from '../game/daily';
import type { DailySelection } from '../game/daily';
import type { GameProgressSnapshot } from '../game/progress';
import { PersistenceError } from '../persistence/errors';
import type { ProgressStore } from '../persistence/types';
import { createGameController } from './game-controller';
import type {
  GameController,
  GameControllerControls,
  GameControllerOptions,
} from './game-controller';

export interface DailyGameControllerOptions {
  container: HTMLElement;
  status: HTMLElement;
  controls?: GameControllerControls;
  dateElement: HTMLElement;
  formatElement: HTMLElement;
  completionElement: HTMLElement;
  loader: Pick<CatalogLoader, 'loadGroup'>;
  store?: Pick<ProgressStore, 'getProgress' | 'saveProgress'>;
  completedDates?: Set<string>;
  now?: () => Date;
  setTimeout?: (handler: () => void, delay: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  onPersistenceError?: (error: unknown) => void;
  createController?: (options: GameControllerOptions) => GameController;
}

export interface DailyGameController {
  start: () => Promise<void>;
  destroy: () => void;
}

export function formatDailyDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}.${month}.${year}`;
}

function getDifficultyLabel(difficulty: DailySelection['difficulty']): string {
  return difficulty[0].toUpperCase() + difficulty.slice(1);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unbekannter Fehler.';
}

export function createDailyGameController(
  options: DailyGameControllerOptions,
): DailyGameController {
  const { container, status, loader, store } = options;
  const now = options.now ?? (() => new Date());
  const completedDates = options.completedDates ?? new Set<string>();
  const createController = options.createController ?? createGameController;
  const schedule =
    options.setTimeout ??
    ((handler: () => void, delay: number) => globalThis.setTimeout(handler, delay));
  const cancel =
    options.clearTimeout ?? ((handle: unknown) => globalThis.clearTimeout(handle as number));
  let gameController: GameController | undefined;
  let midnightTimer: unknown;
  let requestId = 0;
  let destroyed = false;
  let activeDate: string | undefined;

  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  function reportPersistenceError(error: unknown): void {
    if (!destroyed) {
      options.onPersistenceError?.(error);
    }
  }

  function clearMidnightTimer(): void {
    if (midnightTimer !== undefined) {
      cancel(midnightTimer);
      midnightTimer = undefined;
    }
  }

  function updateCompletion(date: string): void {
    if (activeDate !== date) {
      return;
    }
    const completed = completedDates.has(date);
    options.completionElement.textContent = completed
      ? 'Heute bereits gelöst ✓'
      : 'Noch nicht gelöst';
    if (completed) {
      options.completionElement.dataset.completed = 'true';
    } else {
      delete options.completionElement.dataset.completed;
    }
  }

  function updateInfo(selection: DailySelection): void {
    activeDate = selection.date;
    options.dateElement.textContent = `Tagesrätsel vom ${formatDailyDate(selection.date)} (${DAILY_TIME_ZONE})`;
    options.formatElement.textContent = `${selection.format.rows}×${selection.format.columns} · ${getDifficultyLabel(selection.difficulty)}`;
    updateCompletion(selection.date);
  }

  function scheduleNextMidnight(): void {
    if (destroyed) {
      return;
    }
    clearMidnightTimer();
    const delay = getMillisecondsUntilNextBerlinDay(now());
    midnightTimer = schedule(() => {
      midnightTimer = undefined;
      void start();
    }, delay);
  }

  async function start(): Promise<void> {
    if (destroyed) {
      return;
    }

    const currentRequest = ++requestId;
    clearMidnightTimer();
    gameController?.destroy();
    gameController = undefined;
    container.replaceChildren();
    delete container.dataset.complete;
    status.dataset.kind = 'loading';
    status.textContent = 'Tagesrätsel wird geladen …';

    try {
      const selection = getDailySelection(now());
      const key = `daily:${selection.date}`;
      updateInfo(selection);
      scheduleNextMidnight();
      const puzzles = await loader.loadGroup(selection.format, selection.difficulty);
      if (destroyed || currentRequest !== requestId) {
        return;
      }

      const puzzle = puzzles.find((candidate) => candidate.id === selection.puzzleId);
      if (!puzzle) {
        throw new CatalogEmptyError(
          `Tagesrätsel ${selection.puzzleId} wurde im Katalog nicht gefunden.`,
        );
      }

      let initialProgress: GameProgressSnapshot | undefined;
      if (store) {
        initialProgress = await store.getProgress(key, puzzle);
        if (destroyed || currentRequest !== requestId) {
          return;
        }
      }
      let completedAt =
        initialProgress?.completedAt ??
        (initialProgress?.completed ? initialProgress.updatedAt : undefined);
      if (completedAt) {
        completedDates.add(selection.date);
        updateCompletion(selection.date);
      }

      gameController = createController({
        container,
        status,
        puzzle,
        initialProgress,
        onProgress: store
          ? (progress) => {
              const saved = completedAt ? { ...progress, completedAt } : progress;
              void store.saveProgress(key, saved).catch(reportPersistenceError);
            }
          : undefined,
        controls: options.controls,
        now: () => now().getTime(),
        setTimeout: schedule,
        clearTimeout: cancel,
        onComplete: () => {
          completedAt ??= new Date(now().getTime()).toISOString();
          completedDates.add(selection.date);
          updateCompletion(selection.date);
        },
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
    }
  }

  return {
    start,
    destroy: () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      requestId += 1;
      clearMidnightTimer();
      gameController?.destroy();
      gameController = undefined;
      container.replaceChildren();
      delete container.dataset.complete;
      status.textContent = '';
      delete status.dataset.kind;
    },
  };
}
