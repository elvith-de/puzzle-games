import { createActiveTimer, formatElapsedTime } from '../game/active-timer';
import { getCellIndex, getConflictReport, isSolved } from '../game/rules';
import { createGameState, playCell, resetGameState, undoLastMove } from '../game/state';
import type { ConflictReport, GameState, Puzzle } from '../game/types';
import { renderGrid } from './grid-dom';

const CONFLICT_DELAY_IN_MILLISECONDS = 2000;
const TIMER_UPDATE_INTERVAL_IN_MILLISECONDS = 1000;
const INPUT_GROUP_WINDOW_IN_MILLISECONDS = 500;
const DEFAULT_STATUS =
  'Eigene Felder aktivieren. Konflikte erscheinen zwei Sekunden nach der letzten Eingabe.';

export interface ResetConfirmationControls {
  container: HTMLElement;
  confirmButton: HTMLButtonElement;
  cancelButton: HTMLButtonElement;
}

export interface GameControllerControls {
  timer: HTMLElement;
  moveCount: HTMLElement;
  undoButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  resetConfirmation: ResetConfirmationControls;
}

export interface GameControllerOptions {
  container: HTMLElement;
  status: HTMLElement;
  puzzle: Puzzle;
  controls?: GameControllerControls;
  now?: () => number;
  setTimeout?: (handler: () => void, delay: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
  setInterval?: (handler: () => void, delay: number) => unknown;
  clearInterval?: (handle: unknown) => void;
  visibilityTarget?: Pick<
    Document,
    'visibilityState' | 'addEventListener' | 'removeEventListener'
  >;
  pageTarget?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
}

export interface GameController {
  getState: () => GameState;
  getElapsedMilliseconds: () => number;
  destroy: () => void;
}

export function createGameController(options: GameControllerOptions): GameController {
  const { container, status, puzzle, controls } = options;
  const schedule =
    options.setTimeout ??
    ((handler: () => void, delay: number) => globalThis.setTimeout(handler, delay));
  const cancel =
    options.clearTimeout ?? ((handle: unknown) => globalThis.clearTimeout(handle as number));
  const scheduleInterval =
    options.setInterval ??
    ((handler: () => void, delay: number) => globalThis.setInterval(handler, delay));
  const cancelInterval =
    options.clearInterval ?? ((handle: unknown) => globalThis.clearInterval(handle as number));
  const visibilityTarget =
    options.visibilityTarget ?? (typeof document === 'undefined' ? undefined : document);
  const pageTarget = options.pageTarget ?? (typeof window === 'undefined' ? undefined : window);
  const now = options.now ?? Date.now;
  const timer = createActiveTimer(now);
  let state = createGameState(puzzle);
  let completed = isSolved(state.cells, state.puzzle);
  let cellElements: HTMLButtonElement[] = [];
  let conflictTimer: unknown;
  let timerInterval: unknown;
  let pageActive = true;
  let destroyed = false;
  let lastInput: { index: number; timestamp: number } | undefined;
  let resetConfirmationOpen = false;

  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  function updateTimerDisplay(): void {
    if (controls) {
      controls.timer.textContent = `Zeit: ${formatElapsedTime(timer.getElapsedMilliseconds())}`;
    }
  }

  function updateControls(): void {
    if (!controls) {
      return;
    }
    updateTimerDisplay();
    controls.moveCount.textContent = `Züge: ${state.moveCount}`;
    controls.undoButton.disabled = resetConfirmationOpen || state.history.length === 0;
    controls.resetButton.disabled = resetConfirmationOpen;
    controls.resetButton.setAttribute('aria-expanded', String(resetConfirmationOpen));
    controls.resetConfirmation.container.hidden = !resetConfirmationOpen;
    for (const cell of cellElements) {
      cell.disabled = resetConfirmationOpen;
    }
  }

  function clearTimerInterval(): void {
    if (timerInterval !== undefined) {
      cancelInterval(timerInterval);
      timerInterval = undefined;
    }
  }

  function syncTimer(): void {
    const visible = (visibilityTarget?.visibilityState ?? 'visible') === 'visible';
    const shouldRun = !destroyed && !completed && pageActive && visible;
    if (shouldRun) {
      timer.start();
      if (controls && timerInterval === undefined) {
        timerInterval = scheduleInterval(
          updateTimerDisplay,
          TIMER_UPDATE_INTERVAL_IN_MILLISECONDS,
        );
      }
    } else {
      timer.pause();
      clearTimerInterval();
    }
    updateTimerDisplay();
  }

  function handleVisibilityChange(): void {
    syncTimer();
  }

  function handlePageHide(): void {
    pageActive = false;
    syncTimer();
  }

  function handlePageShow(): void {
    pageActive = true;
    syncTimer();
  }

  function cancelConflictCheck(): void {
    if (conflictTimer !== undefined) {
      cancel(conflictTimer);
      conflictTimer = undefined;
    }
  }

  function clearConflictMarks(): void {
    for (const cell of cellElements) {
      delete cell.dataset.conflict;
      cell.removeAttribute('aria-description');
    }
  }

  function showDefaultStatus(): void {
    delete container.dataset.complete;
    status.dataset.kind = 'default';
    status.textContent = DEFAULT_STATUS;
  }

  function showCompletion(): void {
    container.dataset.complete = 'true';
    clearConflictMarks();
    status.dataset.kind = 'complete';
    status.textContent = 'Gelöst! Das Feld ist vollständig und regelkonform.';
  }

  function renderConflictCheck(): void {
    const report = getConflictReport(state.cells, state.puzzle);
    clearConflictMarks();
    markConflicts(report);

    const parts: string[] = [];
    if (report.adjacencyPositions.length > 0) {
      const count = report.adjacencyPositions.length;
      parts.push(`${count} ${count === 1 ? 'Adjazenzkonflikt' : 'Adjazenzkonflikte'}`);
    }
    if (report.countConflicts.length > 0) {
      const count = report.countConflicts.length;
      parts.push(`${count} ${count === 1 ? 'Anzahlkonflikt' : 'Anzahlkonflikte'}`);
    }

    if (parts.length === 0) {
      status.dataset.kind = 'none';
      status.textContent = 'Keine Konflikte.';
    } else {
      status.dataset.kind = 'conflict';
      status.textContent = `Konflikte: ${parts.join(' und ')}.`;
    }
  }

  function markConflicts(report: ConflictReport): void {
    const adjacency = new Set(
      report.adjacencyPositions.map((position) => getCellIndex(state.puzzle, position)),
    );

    for (const cell of cellElements) {
      const index = Number(cell.dataset.cellIndex);
      const position = {
        row: Math.floor(index / state.puzzle.columns),
        column: index % state.puzzle.columns,
      };
      const value = state.cells[index];
      const descriptions: string[] = [];

      if (adjacency.has(index)) {
        descriptions.push('Adjazenzkonflikt: mindestens drei gleiche Symbole in Folge.');
      }
      for (const conflict of report.countConflicts) {
        const inLine =
          conflict.orientation === 'row'
            ? position.row === conflict.index
            : position.column === conflict.index;
        if (inLine && value === conflict.symbol) {
          const line = conflict.orientation === 'row' ? 'Zeile' : 'Spalte';
          const symbols = conflict.symbol === 'caterpillar' ? 'Raupen' : 'Schmetterlinge';
          descriptions.push(
            `Anzahlkonflikt in ${line} ${conflict.index + 1}: ${conflict.count} ${symbols} bei höchstens ${conflict.limit}.`,
          );
        }
      }

      if (descriptions.length > 0) {
        cell.dataset.conflict = 'true';
        cell.setAttribute('aria-description', descriptions.join(' '));
      }
    }
  }

  function scheduleConflictCheck(): void {
    cancelConflictCheck();
    delete container.dataset.complete;
    clearConflictMarks();
    status.dataset.kind = 'pending';
    status.textContent = 'Konflikte werden in zwei Sekunden geprüft.';
    conflictTimer = schedule(() => {
      conflictTimer = undefined;
      renderConflictCheck();
    }, CONFLICT_DELAY_IN_MILLISECONDS);
  }

  function render(focusIndex?: number): void {
    cellElements = renderGrid(container, state.puzzle, state.cells, handleCellClick);
    updateControls();
    if (focusIndex !== undefined) {
      cellElements[focusIndex]?.focus({ preventScroll: true });
    }
  }

  function handleCellClick(index: number): void {
    if (destroyed || resetConfirmationOpen) {
      return;
    }
    const timestamp = now();
    const groupWithPrevious =
      lastInput?.index === index &&
      timestamp >= lastInput.timestamp &&
      timestamp - lastInput.timestamp <= INPUT_GROUP_WINDOW_IN_MILLISECONDS;
    const next = playCell(state, index, { groupWithPrevious });
    if (next === state) {
      return;
    }

    lastInput = { index, timestamp };
    state = next;
    completed = isSolved(state.cells, state.puzzle);
    render(index);
    if (completed) {
      cancelConflictCheck();
      showCompletion();
    } else {
      scheduleConflictCheck();
    }
    syncTimer();
  }

  function handleUndo(): void {
    if (destroyed || resetConfirmationOpen) {
      return;
    }
    const next = undoLastMove(state);
    if (next === state) {
      return;
    }

    lastInput = undefined;
    state = next;
    completed = isSolved(state.cells, state.puzzle);
    render();
    if (completed) {
      cancelConflictCheck();
      showCompletion();
    } else {
      scheduleConflictCheck();
      status.textContent = 'Zug zurückgenommen. Konflikte werden in zwei Sekunden geprüft.';
    }
    syncTimer();
  }

  function handleResetRequest(): void {
    if (destroyed || resetConfirmationOpen || !controls) {
      return;
    }
    resetConfirmationOpen = true;
    updateControls();
    controls.resetConfirmation.cancelButton.focus({ preventScroll: true });
  }

  function closeResetConfirmation(restoreFocus: boolean): void {
    resetConfirmationOpen = false;
    updateControls();
    if (restoreFocus) {
      controls?.resetButton.focus({ preventScroll: true });
    }
  }

  function handleResetCancel(): void {
    if (destroyed || !resetConfirmationOpen) {
      return;
    }
    closeResetConfirmation(true);
  }

  function handleResetConfirm(): void {
    if (destroyed || !resetConfirmationOpen) {
      return;
    }
    closeResetConfirmation(false);
    handleReset();
    controls?.resetButton.focus({ preventScroll: true });
  }

  function handleResetConfirmationKeydown(event: KeyboardEvent): void {
    if (!resetConfirmationOpen || event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    handleResetCancel();
  }

  function handleReset(): void {
    if (destroyed) {
      return;
    }
    lastInput = undefined;
    cancelConflictCheck();
    clearConflictMarks();
    state = resetGameState(state);
    completed = isSolved(state.cells, state.puzzle);
    timer.reset();
    render();
    if (completed) {
      showCompletion();
    } else {
      showDefaultStatus();
      status.textContent = 'Rätsel zurückgesetzt. Eigene Felder aktivieren.';
    }
    syncTimer();
  }

  controls?.undoButton.addEventListener('click', handleUndo);
  controls?.resetButton.addEventListener('click', handleResetRequest);
  controls?.resetConfirmation.confirmButton.addEventListener('click', handleResetConfirm);
  controls?.resetConfirmation.cancelButton.addEventListener('click', handleResetCancel);
  controls?.resetConfirmation.container.addEventListener(
    'keydown',
    handleResetConfirmationKeydown,
  );
  visibilityTarget?.addEventListener?.('visibilitychange', handleVisibilityChange);
  pageTarget?.addEventListener?.('pagehide', handlePageHide);
  pageTarget?.addEventListener?.('pageshow', handlePageShow);

  render();
  if (completed) {
    showCompletion();
  } else {
    showDefaultStatus();
  }
  syncTimer();

  return {
    getState: () => state,
    getElapsedMilliseconds: () => timer.getElapsedMilliseconds(),
    destroy: () => {
      if (destroyed) {
        return;
      }
      destroyed = true;
      lastInput = undefined;
      resetConfirmationOpen = false;
      cancelConflictCheck();
      clearTimerInterval();
      timer.pause();
      controls?.undoButton.removeEventListener('click', handleUndo);
      controls?.resetButton.removeEventListener('click', handleResetRequest);
      controls?.resetConfirmation.confirmButton.removeEventListener('click', handleResetConfirm);
      controls?.resetConfirmation.cancelButton.removeEventListener('click', handleResetCancel);
      controls?.resetConfirmation.container.removeEventListener(
        'keydown',
        handleResetConfirmationKeydown,
      );
      visibilityTarget?.removeEventListener?.('visibilitychange', handleVisibilityChange);
      pageTarget?.removeEventListener?.('pagehide', handlePageHide);
      pageTarget?.removeEventListener?.('pageshow', handlePageShow);
      container.replaceChildren();
      delete container.dataset.complete;
      status.textContent = '';
      delete status.dataset.kind;
      if (controls) {
        controls.timer.textContent = 'Zeit: 00:00';
        controls.moveCount.textContent = 'Züge: 0';
        controls.undoButton.disabled = true;
        controls.resetButton.disabled = true;
        controls.resetButton.setAttribute('aria-expanded', 'false');
        controls.resetConfirmation.container.hidden = true;
      }
    },
  };
}
