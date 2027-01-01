import { createActiveTimer, formatElapsedTime } from '../game/active-timer';
import { getLogicalNextStep } from '../game/logical-solver';
import {
  createGameProgressSnapshot,
  restoreGameProgress,
} from '../game/progress';
import type { GameProgressSnapshot, LastInputSnapshot } from '../game/progress';
import { getCellIndex, getConflictReport, isSolved } from '../game/rules';
import {
  createGameState,
  playCell,
  registerHint,
  resetGameState,
  undoLastMove,
} from '../game/state';
import type { ConflictReport, GameState, Puzzle } from '../game/types';
import { renderGrid, updateGridCell } from './grid-dom';
import { clearHintMarker, getHintSymbolLabel, markHint } from './hint-marker';
import type { HintMarker } from './hint-marker';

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
  hintCount: HTMLElement;
  hintButton: HTMLButtonElement;
  celebration: HTMLElement;
  undoButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  resetConfirmation: ResetConfirmationControls;
}

export interface GameControllerOptions {
  container: HTMLElement;
  status: HTMLElement;
  puzzle: Puzzle;
  initialProgress?: GameProgressSnapshot;
  onProgress?: (progress: GameProgressSnapshot) => void;
  controls?: GameControllerControls;
  onComplete?: () => void;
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
  const restored = options.initialProgress
    ? restoreGameProgress(puzzle, options.initialProgress)
    : undefined;
  const timer = createActiveTimer(now, options.initialProgress?.elapsedMilliseconds ?? 0);
  let state = restored?.state ?? createGameState(puzzle);
  let completed = restored?.completed ?? isSolved(state.cells, state.puzzle);
  let cellElements: HTMLButtonElement[] = [];
  let conflictTimer: unknown;
  let timerInterval: unknown;
  let pageActive = true;
  let destroyed = false;
  let lastInput: LastInputSnapshot | undefined = restored?.lastInput;
  let resetConfirmationOpen = false;
  let hintMarker: HintMarker | undefined;

  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');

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
    controls.hintCount.textContent = `Hinweise: ${state.hintCount}`;
    controls.hintButton.disabled = resetConfirmationOpen || completed;
    controls.undoButton.disabled = resetConfirmationOpen || state.history.length === 0;
    controls.resetButton.disabled = resetConfirmationOpen;
    controls.resetButton.setAttribute('aria-expanded', String(resetConfirmationOpen));
    controls.resetConfirmation.container.hidden = !resetConfirmationOpen;
    for (const cell of cellElements) {
      cell.disabled = resetConfirmationOpen;
    }
  }

  function clearHint(): void {
    clearHintMarker(hintMarker);
    hintMarker = undefined;
  }

  function hideCelebration(): void {
    if (controls) {
      controls.celebration.hidden = true;
    }
  }

  function clearTimerInterval(): void {
    if (timerInterval !== undefined) {
      cancelInterval(timerInterval);
      timerInterval = undefined;
    }
  }

  function saveProgress(force = false): void {
    if ((!force && destroyed) || !options.onProgress) {
      return;
    }
    options.onProgress(
      createGameProgressSnapshot(state, timer.getElapsedMilliseconds(), lastInput, now()),
    );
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
    saveProgress();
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
    hideCelebration();
    status.dataset.kind = 'default';
    status.textContent = DEFAULT_STATUS;
  }

  function showCompletion(): void {
    container.dataset.complete = 'true';
    clearConflictMarks();
    status.dataset.kind = 'complete';
    status.textContent = `Gelöst! Zeit: ${formatElapsedTime(timer.getElapsedMilliseconds())}, Züge: ${state.moveCount}, Hinweise: ${state.hintCount}.`;
    if (controls) {
      controls.celebration.hidden = false;
    }
    options.onComplete?.();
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

  function getInputStatusPrefix(): string {
    if (!lastInput) {
      return '';
    }
    const value = state.cells[lastInput.index];
    const valueLabel = value === 'empty' ? 'leer' : getHintSymbolLabel(value);
    const row = Math.floor(lastInput.index / state.puzzle.columns) + 1;
    const column = (lastInput.index % state.puzzle.columns) + 1;
    return `Zeile ${row}, Spalte ${column}: ${valueLabel}. `;
  }

  function scheduleConflictCheck(): void {
    cancelConflictCheck();
    delete container.dataset.complete;
    hideCelebration();
    clearConflictMarks();
    status.dataset.kind = 'pending';
    status.textContent = `${getInputStatusPrefix()}Konflikte werden in zwei Sekunden geprüft.`;
    conflictTimer = schedule(() => {
      conflictTimer = undefined;
      renderConflictCheck();
    }, CONFLICT_DELAY_IN_MILLISECONDS);
  }

  function render(): void {
    cellElements = renderGrid(container, state.puzzle, state.cells, handleCellClick);
    updateControls();
  }

  function updateCellInput(index: number): void {
    clearConflictMarks();
    updateGridCell(cellElements, state.puzzle, state.cells, index);
    updateControls();
    cellElements[index]?.focus({ preventScroll: true });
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

    clearHint();
    lastInput = { index, timestamp };
    state = next;
    completed = isSolved(state.cells, state.puzzle);
    updateCellInput(index);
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

    clearHint();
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

  function handleHint(): void {
    if (destroyed || resetConfirmationOpen || completed) {
      return;
    }
    lastInput = undefined;
    state = registerHint(state);
    const deduction = getLogicalNextStep(state.cells, state.puzzle);
    updateControls();
    saveProgress();

    if (!deduction) {
      clearHint();
      status.dataset.kind = 'hint-empty';
      status.textContent =
        'Kein logischer Hinweis verfügbar. Prüfe deine Einträge auf Konflikte.';
      return;
    }

    hintMarker = markHint(hintMarker, cellElements, state.puzzle, deduction);
    status.dataset.kind = 'hint';
    status.textContent = `Hinweis ${state.hintCount}: Zeile ${deduction.position.row + 1}, Spalte ${deduction.position.column + 1}: ${getHintSymbolLabel(deduction.symbol)}. ${deduction.explanation}`;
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
    clearHint();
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

  controls?.hintButton.addEventListener('click', handleHint);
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
    if (options.initialProgress) {
      status.textContent = 'Gespeicherter Spielstand wiederhergestellt.';
    }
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
      resetConfirmationOpen = false;
      clearHint();
      cancelConflictCheck();
      clearTimerInterval();
      timer.pause();
      saveProgress(true);
      lastInput = undefined;
      controls?.hintButton.removeEventListener('click', handleHint);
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
        controls.hintCount.textContent = 'Hinweise: 0';
        controls.hintButton.disabled = true;
        controls.celebration.hidden = true;
        controls.undoButton.disabled = true;
        controls.resetButton.disabled = true;
        controls.resetButton.setAttribute('aria-expanded', 'false');
        controls.resetConfirmation.container.hidden = true;
      }
    },
  };
}
