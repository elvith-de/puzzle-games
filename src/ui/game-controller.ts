import { getCellIndex, getConflictReport, isSolved } from '../game/rules';
import { createGameState, playCell } from '../game/state';
import type { ConflictReport, GameState, Puzzle } from '../game/types';
import { renderGrid } from './grid-dom';

const CONFLICT_DELAY_IN_MILLISECONDS = 2000;
const DEFAULT_STATUS =
  'Eigene Felder aktivieren. Konflikte erscheinen zwei Sekunden nach der letzten Eingabe.';

export interface GameControllerOptions {
  container: HTMLElement;
  status: HTMLElement;
  puzzle: Puzzle;
  setTimeout?: (handler: () => void, delay: number) => unknown;
  clearTimeout?: (handle: unknown) => void;
}

export interface GameController {
  getState: () => GameState;
  destroy: () => void;
}

export function createGameController(options: GameControllerOptions): GameController {
  const { container, status, puzzle } = options;
  const schedule =
    options.setTimeout ?? ((handler: () => void, delay: number) => globalThis.setTimeout(handler, delay));
  const cancel =
    options.clearTimeout ?? ((handle: unknown) => globalThis.clearTimeout(handle as number));
  let state = createGameState(puzzle);
  let cellElements: HTMLButtonElement[] = [];
  let conflictTimer: unknown;

  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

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
    if (focusIndex !== undefined) {
      cellElements[focusIndex]?.focus({ preventScroll: true });
    }
  }

  function handleCellClick(index: number): void {
    const next = playCell(state, index);
    if (next === state) {
      return;
    }

    state = next;
    render(index);
    if (isSolved(state.cells, state.puzzle)) {
      cancelConflictCheck();
      showCompletion();
    } else {
      scheduleConflictCheck();
    }
  }

  render();
  if (isSolved(state.cells, state.puzzle)) {
    showCompletion();
  } else {
    showDefaultStatus();
  }

  return {
    getState: () => state,
    destroy: () => {
      cancelConflictCheck();
      container.replaceChildren();
      delete container.dataset.complete;
      status.textContent = '';
      delete status.dataset.kind;
    },
  };
}
