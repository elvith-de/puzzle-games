import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

function setup(puzzle: Puzzle): {
  controller: GameController;
  container: FakeElement;
  timer: FakeElement;
  moveCount: FakeElement;
  undoButton: FakeElement;
  resetButton: FakeElement;
  visibility: FakeVisibilityTarget;
  page: FakeElement;
} {
  const container = new FakeElement('section');
  const status = new FakeElement('p');
  const timer = new FakeElement('span');
  const moveCount = new FakeElement('span');
  const undoButton = new FakeElement('button');
  const resetButton = new FakeElement('button');
  const visibility = new FakeVisibilityTarget('document');
  const page = new FakeElement('window');
  const controls: GameControllerControls = {
    timer: timer as unknown as HTMLElement,
    moveCount: moveCount as unknown as HTMLElement,
    undoButton: undoButton as unknown as HTMLButtonElement,
    resetButton: resetButton as unknown as HTMLButtonElement,
  };
  const controller = createGameController({
    container: container as unknown as HTMLElement,
    status: status as unknown as HTMLElement,
    puzzle,
    controls,
    now: () => Date.now(),
    visibilityTarget: visibility as unknown as Document,
    pageTarget: page as unknown as Window,
  });
  activeControllers.push(controller);
  return {
    controller,
    container,
    timer,
    moveCount,
    undoButton,
    resetButton,
    visibility,
    page,
  };
}

function getCells(container: FakeElement): FakeElement[] {
  return container.children[0].children[0].children;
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

  it('setzt Feld, Historie, Züge und Timer zurück und lässt Vorgaben unverändert', () => {
    const initialCells = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'butterfly';
    const { controller, container, timer, moveCount, undoButton, resetButton } = setup(
      createPuzzle(initialCells),
    );
    getCells(container)[1].dispatch('click');
    getCells(container)[2].dispatch('click');
    vi.advanceTimersByTime(4000);
    expect(timer.textContent).toBe('Zeit: 00:04');

    resetButton.dispatch('click');

    expect(controller.getState().cells).toEqual(initialCells);
    expect(controller.getState().history).toEqual([]);
    expect(controller.getState().moveCount).toBe(0);
    expect(controller.getState().hintCount).toBe(0);
    expect(moveCount.textContent).toBe('Züge: 0');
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

  it('entfernt beim Destroy Timer und sämtliche Control-Listener', () => {
    const { controller, container, timer, moveCount, undoButton, resetButton, visibility, page } =
      setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    vi.advanceTimersByTime(1000);
    const cell = getCells(container)[0];
    cell.dispatch('click');
    const state = controller.getState();

    controller.destroy();
    cell.dispatch('click');
    undoButton.dispatch('click');
    resetButton.dispatch('click');
    visibility.dispatch('visibilitychange');
    page.dispatch('pageshow');

    expect(controller.getState()).toBe(state);
    expect(vi.getTimerCount()).toBe(0);
    expect(timer.textContent).toBe('Zeit: 00:00');
    expect(moveCount.textContent).toBe('Züge: 0');
    expect(undoButton.disabled).toBe(true);
    expect(resetButton.disabled).toBe(true);
  });
});
