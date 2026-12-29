import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameProgressSnapshot } from '../../src/game/progress';
import type { CellValue, Puzzle } from '../../src/game/types';
import { createGameController } from '../../src/ui/game-controller';
import type {
  GameController,
  GameControllerControls,
} from '../../src/ui/game-controller';
import { FakeElement } from './dom-helpers';
import { createSolvedCells } from './solver-helpers';

class FakeVisibilityTarget extends FakeElement {
  visibilityState = 'visible';
}

const activeControllers: GameController[] = [];

function createPuzzle(initialCells: readonly CellValue[]): Puzzle {
  return {
    id: 'controller-session-test',
    rows: 6,
    columns: 6,
    difficulty: 'leicht',
    initialCells,
  };
}

function setup(
  puzzle: Puzzle,
  onComplete?: () => void,
  initialProgress?: GameProgressSnapshot,
  onProgress?: (progress: GameProgressSnapshot) => void,
): {
  controller: GameController;
  container: FakeElement;
  status: FakeElement;
  timer: FakeElement;
  moveCount: FakeElement;
  hintCount: FakeElement;
  hintButton: FakeElement;
  celebration: FakeElement;
  undoButton: FakeElement;
  resetButton: FakeElement;
  resetConfirmation: FakeElement;
  resetConfirmButton: FakeElement;
  resetCancelButton: FakeElement;
  visibility: FakeVisibilityTarget;
  page: FakeElement;
} {
  const container = new FakeElement('section');
  const status = new FakeElement('p');
  const timer = new FakeElement('span');
  const moveCount = new FakeElement('span');
  const hintCount = new FakeElement('span');
  const hintButton = new FakeElement('button');
  const celebration = new FakeElement('span');
  const undoButton = new FakeElement('button');
  const resetButton = new FakeElement('button');
  const resetConfirmation = new FakeElement('div');
  const resetConfirmButton = new FakeElement('button');
  const resetCancelButton = new FakeElement('button');
  const visibility = new FakeVisibilityTarget('document');
  const page = new FakeElement('window');
  const controls: GameControllerControls = {
    timer: timer as unknown as HTMLElement,
    moveCount: moveCount as unknown as HTMLElement,
    hintCount: hintCount as unknown as HTMLElement,
    hintButton: hintButton as unknown as HTMLButtonElement,
    celebration: celebration as unknown as HTMLElement,
    undoButton: undoButton as unknown as HTMLButtonElement,
    resetButton: resetButton as unknown as HTMLButtonElement,
    resetConfirmation: {
      container: resetConfirmation as unknown as HTMLElement,
      confirmButton: resetConfirmButton as unknown as HTMLButtonElement,
      cancelButton: resetCancelButton as unknown as HTMLButtonElement,
    },
  };
  const controller = createGameController({
    container: container as unknown as HTMLElement,
    status: status as unknown as HTMLElement,
    puzzle,
    onComplete,
    initialProgress,
    onProgress,
    controls,
    now: () => Date.now(),
    visibilityTarget: visibility as unknown as Document,
    pageTarget: page as unknown as Window,
  });
  activeControllers.push(controller);
  return {
    controller,
    container,
    status,
    timer,
    moveCount,
    hintCount,
    hintButton,
    celebration,
    undoButton,
    resetButton,
    resetConfirmation,
    resetConfirmButton,
    resetCancelButton,
    visibility,
    page,
  };
}

function getCells(container: FakeElement): FakeElement[] {
  return container.children[0].children[0].children;
}

function getHintElements(cell: FakeElement): FakeElement[] {
  return cell.children.filter((child) => child.className === 'cell-hint-symbol');
}

function createHintPuzzle(): Puzzle {
  const initialCells = Array<CellValue>(36).fill('empty');
  for (const column of [0, 2, 4]) {
    initialCells[column] = 'caterpillar';
  }
  return createPuzzle(initialCells);
}

describe('Game-Controller mit Sitzungskontrolle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.stubGlobal('document', {
      createElement: (tagName: string) => new FakeElement(tagName),
    });
  });

  afterEach(() => {
    for (const controller of activeControllers.splice(0)) {
      controller.destroy();
    }
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('zeigt Zeit und Züge und nimmt mehrere Eingaben ohne Zeitverlust zurück', () => {
    const { controller, container, timer, moveCount, undoButton, resetButton } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );

    expect(timer.textContent).toBe('Zeit: 00:00');
    expect(moveCount.textContent).toBe('Züge: 0');
    expect(undoButton.disabled).toBe(true);
    expect(resetButton.disabled).toBe(false);

    vi.advanceTimersByTime(1000);
    getCells(container)[0].dispatch('click');
    getCells(container)[1].dispatch('click');
    expect(moveCount.textContent).toBe('Züge: 2');
    expect(undoButton.disabled).toBe(false);
    const elapsedBeforeUndo = controller.getElapsedMilliseconds();

    undoButton.dispatch('click');
    expect(controller.getState().cells[0]).toBe('caterpillar');
    expect(controller.getState().cells[1]).toBe('empty');
    expect(controller.getState().moveCount).toBe(1);
    expect(controller.getElapsedMilliseconds()).toBe(elapsedBeforeUndo);

    undoButton.dispatch('click');
    expect(controller.getState().cells[0]).toBe('empty');
    expect(controller.getState().history).toHaveLength(0);
    expect(controller.getState().moveCount).toBe(0);
    expect(undoButton.disabled).toBe(true);

    vi.advanceTimersByTime(1000);
    expect(controller.getElapsedMilliseconds()).toBe(elapsedBeforeUndo + 1000);
    expect(timer.textContent).toBe('Zeit: 00:02');
  });

  it('gibt unbegrenzt Hinweise, ohne Feld, Historie oder Zugzahl zu verändern', () => {
    const { controller, container, status, moveCount, hintCount, hintButton } =
      setup(createHintPuzzle());
    const cellsBefore = controller.getState().cells;

    hintButton.dispatch('click');

    expect(controller.getState().hintCount).toBe(1);
    expect(controller.getState().cells).toBe(cellsBefore);
    expect(controller.getState().history).toHaveLength(0);
    expect(controller.getState().moveCount).toBe(0);
    expect(hintCount.textContent).toBe('Hinweise: 1');
    expect(moveCount.textContent).toBe('Züge: 0');
    expect(hintButton.disabled).toBe(false);
    const target = getCells(container)[1];
    expect(target.dataset.value).toBe('empty');
    expect(target.dataset.hint).toBe('true');
    expect(getHintElements(target)).toHaveLength(1);
    expect(getHintElements(target)[0].textContent).toBe('🦋');
    expect(target.getAttribute('aria-label')).toContain('Hinweis: Schmetterling');
    expect(status.dataset.kind).toBe('hint');
    expect(status.textContent).toContain('Hinweis 1: Zeile 1, Spalte 2: Schmetterling.');

    hintButton.dispatch('click');
    expect(controller.getState().hintCount).toBe(2);
    expect(controller.getState().cells).toBe(cellsBefore);
    expect(controller.getState().moveCount).toBe(0);
    expect(getHintElements(target)).toHaveLength(1);
    expect(status.textContent).toContain('Hinweis 2:');
  });

  it('zählt und meldet auch einen Abruf ohne verfügbaren logischen Hinweis', () => {
    const { controller, container, status, hintButton } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );
    const cellsBefore = controller.getState().cells;

    hintButton.dispatch('click');

    expect(controller.getState().hintCount).toBe(1);
    expect(controller.getState().cells).toBe(cellsBefore);
    expect(status.dataset.kind).toBe('hint-empty');
    expect(status.textContent).toBe(
      'Kein logischer Hinweis verfügbar. Prüfe deine Einträge auf Konflikte.',
    );
    expect(hintButton.disabled).toBe(false);
    expect(getCells(container).every((cell) => cell.dataset.hint === undefined)).toBe(true);
  });

  it('entfernt den Marker bei eigener Eingabe und erhält die Hinweise-Zahl beim Undo', () => {
    const { controller, container, undoButton, hintCount, hintButton } =
      setup(createHintPuzzle());
    hintButton.dispatch('click');
    expect(getCells(container)[1].dataset.hint).toBe('true');

    getCells(container)[1].dispatch('click');
    expect(controller.getState().cells[1]).toBe('caterpillar');
    expect(controller.getState().moveCount).toBe(1);
    expect(controller.getState().hintCount).toBe(1);
    expect(getCells(container)[1].dataset.hint).toBeUndefined();
    expect(getHintElements(getCells(container)[1])).toHaveLength(0);

    undoButton.dispatch('click');
    expect(controller.getState().cells[1]).toBe('empty');
    expect(controller.getState().moveCount).toBe(0);
    expect(controller.getState().hintCount).toBe(1);
    expect(hintCount.textContent).toBe('Hinweise: 1');
    expect(getCells(container)[1].dataset.hint).toBeUndefined();
  });

  it('gruppiert einen Doppelklick bis 500 ms und nimmt direkt zum Ausgangswert zurück', () => {
    const { controller, container, moveCount, undoButton } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );

    getCells(container)[0].dispatch('click');
    vi.advanceTimersByTime(500);
    getCells(container)[0].dispatch('click');

    expect(controller.getState().cells[0]).toBe('butterfly');
    expect(controller.getState().moveCount).toBe(1);
    expect(controller.getState().history).toEqual([
      { index: 0, previousValue: 'empty', nextValue: 'butterfly' },
    ]);
    expect(moveCount.textContent).toBe('Züge: 1');
    const elapsedBeforeUndo = controller.getElapsedMilliseconds();

    undoButton.dispatch('click');
    expect(controller.getState().cells[0]).toBe('empty');
    expect(controller.getState().moveCount).toBe(0);
    expect(controller.getState().history).toEqual([]);
    expect(controller.getElapsedMilliseconds()).toBe(elapsedBeforeUndo);
  });

  it('hält Klicks nach mehr als 500 ms als separate Züge und Undo-Schritte', () => {
    const { controller, container, undoButton } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );

    getCells(container)[0].dispatch('click');
    vi.advanceTimersByTime(501);
    getCells(container)[0].dispatch('click');
    expect(controller.getState().cells[0]).toBe('butterfly');
    expect(controller.getState().moveCount).toBe(2);
    expect(controller.getState().history).toHaveLength(2);

    undoButton.dispatch('click');
    expect(controller.getState().cells[0]).toBe('caterpillar');
    expect(controller.getState().moveCount).toBe(1);

    getCells(container)[0].dispatch('click');
    expect(controller.getState().moveCount).toBe(2);
    expect(controller.getState().history).toHaveLength(2);

    undoButton.dispatch('click');
    undoButton.dispatch('click');
    expect(controller.getState().cells[0]).toBe('empty');
    expect(controller.getState().moveCount).toBe(0);
  });

  it('lässt den Spielstand bei Abbrechen und Escape unverändert', () => {
    const {
      controller,
      container,
      undoButton,
      resetButton,
      resetConfirmation,
      resetCancelButton,
    } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    getCells(container)[0].dispatch('click');
    const state = controller.getState();
    const elapsedBeforeConfirmation = controller.getElapsedMilliseconds();
    const cell = getCells(container)[0];

    resetButton.dispatch('click');
    expect(controller.getState()).toBe(state);
    expect(resetConfirmation.hidden).toBe(false);
    expect(resetButton.getAttribute('aria-expanded')).toBe('true');
    expect(resetCancelButton.focused).toBe(true);
    expect(resetButton.disabled).toBe(true);
    expect(undoButton.disabled).toBe(true);
    expect(cell.disabled).toBe(true);

    vi.advanceTimersByTime(1000);
    resetCancelButton.dispatch('click');
    expect(controller.getState()).toBe(state);
    expect(controller.getElapsedMilliseconds()).toBe(elapsedBeforeConfirmation + 1000);
    expect(resetConfirmation.hidden).toBe(true);
    expect(resetButton.getAttribute('aria-expanded')).toBe('false');
    expect(resetButton.focused).toBe(true);
    expect(resetButton.disabled).toBe(false);
    expect(undoButton.disabled).toBe(false);
    expect(cell.disabled).toBe(false);

    resetButton.dispatch('click');
    const preventDefault = vi.fn();
    resetConfirmation.dispatch('keydown', { key: 'Escape', preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(controller.getState()).toBe(state);
    expect(resetConfirmation.hidden).toBe(true);
    expect(resetButton.focused).toBe(true);
  });

  it('setzt Feld, Historie, Züge und Timer erst nach Bestätigung zurück und lässt Vorgaben unverändert', () => {
    const initialCells = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'butterfly';
    const {
      controller,
      container,
      timer,
      moveCount,
      hintCount,
      hintButton,
      undoButton,
      resetButton,
      resetConfirmation,
      resetConfirmButton,
    } = setup(createPuzzle(initialCells));
    getCells(container)[1].dispatch('click');
    getCells(container)[2].dispatch('click');
    vi.advanceTimersByTime(4000);
    expect(timer.textContent).toBe('Zeit: 00:04');
    hintButton.dispatch('click');
    expect(controller.getState().hintCount).toBe(1);

    resetButton.dispatch('click');
    expect(resetConfirmation.hidden).toBe(false);
    expect(controller.getState().moveCount).toBe(2);
    expect(controller.getState().cells).not.toEqual(initialCells);

    resetConfirmButton.dispatch('click');

    expect(resetConfirmation.hidden).toBe(true);
    expect(controller.getState().cells).toEqual(initialCells);
    expect(controller.getState().history).toEqual([]);
    expect(controller.getState().moveCount).toBe(0);
    expect(controller.getState().hintCount).toBe(0);
    expect(moveCount.textContent).toBe('Züge: 0');
    expect(hintCount.textContent).toBe('Hinweise: 0');
    expect(timer.textContent).toBe('Zeit: 00:00');
    expect(undoButton.disabled).toBe(true);
    expect(getCells(container)[0].dataset.given).toBe('true');
    expect(getCells(container)[0].dataset.value).toBe('butterfly');

    vi.advanceTimersByTime(1000);
    expect(controller.getElapsedMilliseconds()).toBe(1000);
    expect(timer.textContent).toBe('Zeit: 00:01');
  });

  it('pausiert bei ausgeblendeter oder verlassener Seite und setzt sichtbare aktive Zeit fort', () => {
    const { controller, timer, visibility, page } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );
    vi.advanceTimersByTime(3000);

    visibility.visibilityState = 'hidden';
    visibility.dispatch('visibilitychange');
    vi.advanceTimersByTime(5000);
    expect(controller.getElapsedMilliseconds()).toBe(3000);
    expect(timer.textContent).toBe('Zeit: 00:03');
    expect(vi.getTimerCount()).toBe(0);

    visibility.visibilityState = 'visible';
    visibility.dispatch('visibilitychange');
    vi.advanceTimersByTime(2000);
    expect(controller.getElapsedMilliseconds()).toBe(5000);

    page.dispatch('pagehide');
    vi.advanceTimersByTime(4000);
    expect(controller.getElapsedMilliseconds()).toBe(5000);

    page.dispatch('pageshow');
    vi.advanceTimersByTime(1000);
    expect(controller.getElapsedMilliseconds()).toBe(6000);
    expect(timer.textContent).toBe('Zeit: 00:06');
  });

  it('zeigt Abschlussstatistik und Animation und beendet die Animation bei weiterem Spiel', () => {
    const initialCells = createSolvedCells({ rows: 6, columns: 6 });
    initialCells[0] = 'empty';
    const onComplete = vi.fn();
    const { controller, container, status, hintButton, celebration } = setup(
      createPuzzle(initialCells),
      onComplete,
    );
    vi.advanceTimersByTime(2000);
    hintButton.dispatch('click');
    expect(controller.getState().hintCount).toBe(1);

    getCells(container)[0].dispatch('click');

    expect(status.textContent).toBe('Gelöst! Zeit: 00:02, Züge: 1, Hinweise: 1.');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(celebration.hidden).toBe(false);
    expect(hintButton.disabled).toBe(true);
    expect(getCells(container)[0].dataset.hint).toBeUndefined();

    getCells(container)[0].dispatch('click');
    expect(celebration.hidden).toBe(true);
    expect(hintButton.disabled).toBe(false);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('stoppt den Timer beim Abschluss und setzt ihn nach Undo fort', () => {
    const initialCells = createSolvedCells({ rows: 6, columns: 6 });
    initialCells[0] = 'empty';
    const { controller, container, timer, undoButton } = setup(createPuzzle(initialCells));
    vi.advanceTimersByTime(2000);

    getCells(container)[0].dispatch('click');
    expect(container.dataset.complete).toBe('true');
    expect(controller.getElapsedMilliseconds()).toBe(2000);
    expect(vi.getTimerCount()).toBe(0);

    vi.advanceTimersByTime(5000);
    expect(controller.getElapsedMilliseconds()).toBe(2000);
    expect(timer.textContent).toBe('Zeit: 00:02');

    undoButton.dispatch('click');
    expect(container.dataset.complete).toBeUndefined();
    expect(controller.getState().moveCount).toBe(0);
    expect(controller.getElapsedMilliseconds()).toBe(2000);

    vi.advanceTimersByTime(1000);
    expect(controller.getElapsedMilliseconds()).toBe(3000);
    expect(timer.textContent).toBe('Zeit: 00:03');
  });

  it('stellt Feld, Eingabegruppe, Historie, Hinweise und Timer nach einem Reload wieder her', () => {
    const puzzle = createPuzzle(Array<CellValue>(36).fill('empty'));
    const firstProgress = vi.fn();
    const first = setup(puzzle, undefined, undefined, firstProgress);
    vi.advanceTimersByTime(3000);
    getCells(first.container)[1].dispatch('click');
    vi.advanceTimersByTime(400);
    getCells(first.container)[1].dispatch('click');
    first.page.dispatch('pagehide');
    const firstSnapshot = firstProgress.mock.calls.at(-1)?.[0] as GameProgressSnapshot;
    expect(firstSnapshot).toMatchObject({
      moveCount: 1,
      hintCount: 0,
      elapsedMilliseconds: 3400,
      lastInput: { index: 1, timestamp: 3400 },
    });
    first.controller.destroy();

    const secondProgress = vi.fn();
    const second = setup(puzzle, undefined, firstSnapshot, secondProgress);
    expect(second.status.textContent).toBe('Gespeicherter Spielstand wiederhergestellt.');
    expect(second.timer.textContent).toBe('Zeit: 00:03');
    expect(second.moveCount.textContent).toBe('Züge: 1');
    expect(getCells(second.container)[1].dataset.value).toBe('butterfly');

    vi.advanceTimersByTime(400);
    getCells(second.container)[1].dispatch('click');
    expect(second.controller.getState().moveCount).toBe(1);
    expect(second.controller.getState().history).toHaveLength(1);
    expect(second.controller.getState().cells[1]).toBe('empty');
    second.hintButton.dispatch('click');
    vi.advanceTimersByTime(1000);
    second.page.dispatch('pagehide');
    const secondSnapshot = secondProgress.mock.calls.at(-1)?.[0] as GameProgressSnapshot;
    expect(secondSnapshot).toMatchObject({
      moveCount: 1,
      hintCount: 1,
      elapsedMilliseconds: 4800,
    });
    second.controller.destroy();

    const third = setup(puzzle, undefined, secondSnapshot);
    expect(third.controller.getState().cells[1]).toBe('empty');
    expect(third.controller.getState().history).toHaveLength(1);
    expect(third.moveCount.textContent).toBe('Züge: 1');
    expect(third.hintCount.textContent).toBe('Hinweise: 1');
    expect(third.timer.textContent).toBe('Zeit: 00:04');
    vi.advanceTimersByTime(1000);
    expect(third.timer.textContent).toBe('Zeit: 00:05');
  });

  it('stellt einen gespeicherten Abschluss ohne neuen Timer wieder her', () => {
    const solvedCells = createSolvedCells({ rows: 6, columns: 6 });
    const initialCells = solvedCells.map((value, index): CellValue =>
      index === 0 ? 'empty' : value,
    );
    const puzzle = createPuzzle(initialCells);
    const firstProgress = vi.fn();
    const first = setup(puzzle, undefined, undefined, firstProgress);
    vi.advanceTimersByTime(2000);
    while (first.controller.getState().cells[0] !== solvedCells[0]) {
      getCells(first.container)[0].dispatch('click');
    }
    const snapshot = firstProgress.mock.calls.at(-1)?.[0] as GameProgressSnapshot;
    expect(snapshot.completed).toBe(true);
    expect(snapshot.elapsedMilliseconds).toBe(2000);
    first.controller.destroy();

    const restored = setup(puzzle, undefined, snapshot);
    expect(restored.container.dataset.complete).toBe('true');
    expect(restored.status.dataset.kind).toBe('complete');
    expect(restored.status.textContent).toContain('Gelöst! Zeit: 00:02');
    expect(restored.timer.textContent).toBe('Zeit: 00:02');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('entfernt beim Destroy Timer und sämtliche Control-Listener', () => {
    const {
      controller,
      container,
      timer,
      moveCount,
      hintCount,
      hintButton,
      celebration,
      undoButton,
      resetButton,
      resetConfirmation,
      resetConfirmButton,
      resetCancelButton,
      visibility,
      page,
    } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    vi.advanceTimersByTime(1000);
    const cell = getCells(container)[0];
    cell.dispatch('click');
    hintButton.dispatch('click');
    const state = controller.getState();
    resetButton.dispatch('click');
    expect(resetConfirmation.hidden).toBe(false);

    controller.destroy();
    cell.dispatch('click');
    hintButton.dispatch('click');
    undoButton.dispatch('click');
    resetButton.dispatch('click');
    resetConfirmButton.dispatch('click');
    resetCancelButton.dispatch('click');
    const preventDefault = vi.fn();
    resetConfirmation.dispatch('keydown', { key: 'Escape', preventDefault });
    visibility.dispatch('visibilitychange');
    page.dispatch('pageshow');

    expect(controller.getState()).toBe(state);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    expect(timer.textContent).toBe('Zeit: 00:00');
    expect(moveCount.textContent).toBe('Züge: 0');
    expect(hintCount.textContent).toBe('Hinweise: 0');
    expect(hintButton.disabled).toBe(true);
    expect(celebration.hidden).toBe(true);
    expect(undoButton.disabled).toBe(true);
    expect(resetButton.disabled).toBe(true);
    expect(resetConfirmation.hidden).toBe(true);
  });
});
