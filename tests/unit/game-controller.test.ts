import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CellValue, Puzzle } from '../../src/game/types';
import { createGameController } from '../../src/ui/game-controller';
import type { GameController } from '../../src/ui/game-controller';
import { FakeElement } from './dom-helpers';
import { createSolvedCells } from './solver-helpers';

function createPuzzle(initialCells: readonly CellValue[]): Puzzle {
  return {
    id: 'controller-test',
    rows: 6,
    columns: 6,
    difficulty: 'leicht',
    initialCells,
  };
}

function setup(puzzle: Puzzle): {
  container: FakeElement;
  status: FakeElement;
  controller: GameController;
} {
  const container = new FakeElement('section');
  const status = new FakeElement('p');
  const controller = createGameController({
    container: container as unknown as HTMLElement,
    status: status as unknown as HTMLElement,
    puzzle,
  });
  return { container, status, controller };
}

function getCells(container: FakeElement): FakeElement[] {
  return container.children[0].children[0].children;
}

describe('Game-Controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', {
      createElement: (tagName: string) => new FakeElement(tagName),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('durchläuft den Eingabezyklus und setzt eine Live-Statusregion', () => {
    const { container, status } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));

    for (const expected of ['caterpillar', 'butterfly', 'empty']) {
      getCells(container)[0].dispatch('click');
      expect(getCells(container)[0].dataset.value).toBe(expected);
      expect(getCells(container)[0].focused).toBe(true);
    }
    expect(status.getAttribute('role')).toBe('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
  });

  it('meldet Position und neuen Wert jeder Eingabe in der Live-Region', () => {
    const { container, status, controller } = setup(
      createPuzzle(Array<CellValue>(36).fill('empty')),
    );
    const expected = [
      ['caterpillar', 'Raupe'],
      ['butterfly', 'Schmetterling'],
      ['empty', 'leer'],
    ] as const;

    for (const [value, label] of expected) {
      getCells(container)[13].dispatch('click');
      expect(getCells(container)[13].dataset.value).toBe(value);
      expect(status.textContent).toBe(
        `Zeile 3, Spalte 2: ${label}. Konflikte werden in zwei Sekunden geprüft.`,
      );
    }
    expect(status.getAttribute('aria-atomic')).toBe('true');
    controller.destroy();
  });

  it('aktualisiert Eingaben ohne Grid-Buttons zu ersetzen', () => {
    const { container, controller } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    const initialCells = getCells(container);
    const target = initialCells[13];

    target.dispatch('click');
    const updatedCells = getCells(container);

    expect(updatedCells.every((cell, index) => cell === initialCells[index])).toBe(true);
    expect(updatedCells[13].dataset.value).toBe('caterpillar');
    expect(updatedCells[13].children[0].textContent).toBe('🐛');
    expect(updatedCells[13].getAttribute('aria-label')).toContain('Raupe');
    expect(updatedCells[13].focused).toBe(true);
    controller.destroy();
  });

  it('springt nach einer Eingabe mit ArrowUp in dieselbe Spalte der vorherigen Zeile', () => {
    const { container, controller } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    getCells(container)[13].dispatch('click');
    const cells = getCells(container);
    const preventDefault = vi.fn();

    expect(cells[13].focused).toBe(true);
    cells[13].dispatch('keydown', { key: 'ArrowUp', preventDefault });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(cells[7].focused).toBe(true);
    expect(cells[6].focused).toBe(false);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[7]]);
    expect(controller.getState().cells[13]).toBe('caterpillar');
    controller.destroy();
  });

  it('verändert Vorgaben weder im Zustand noch im Timer', () => {
    const initialCells = Array<CellValue>(36).fill('empty');
    initialCells[0] = 'butterfly';
    const { container, controller } = setup(createPuzzle(initialCells));
    const state = controller.getState();

    getCells(container)[0].dispatch('click');

    expect(controller.getState()).toBe(state);
    expect(getCells(container)[0].dataset.value).toBe('butterfly');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('markiert Adjazenzkonflikte erst nach zwei Sekunden und startet die Wartezeit neu', () => {
    const { container, status } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    for (const index of [0, 1, 2]) {
      getCells(container)[index].dispatch('click');
    }

    vi.advanceTimersByTime(1999);
    expect(getCells(container).every((cell) => cell.dataset.conflict === undefined)).toBe(true);
    vi.advanceTimersByTime(1);
    for (const index of [0, 1, 2]) {
      expect(getCells(container)[index].dataset.conflict).toBe('true');
      expect(getCells(container)[index].getAttribute('aria-description')).toContain(
        'Adjazenzkonflikt',
      );
    }
    expect(status.dataset.kind).toBe('conflict');

    getCells(container)[6].dispatch('click');
    expect(getCells(container).every((cell) => cell.dataset.conflict === undefined)).toBe(true);
    expect(status.dataset.kind).toBe('pending');
    vi.advanceTimersByTime(1999);
    expect(getCells(container).every((cell) => cell.dataset.conflict === undefined)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(getCells(container)[0].dataset.conflict).toBe('true');
  });

  it('markiert Anzahl-Konflikte erst oberhalb des Linienlimits nach der Debounce-Zeit', () => {
    const { container, status } = setup(createPuzzle(Array<CellValue>(36).fill('empty')));
    for (const index of [0, 2, 4]) {
      getCells(container)[index].dispatch('click');
    }
    vi.advanceTimersByTime(2000);
    expect(status.dataset.kind).toBe('none');

    getCells(container)[5].dispatch('click');
    expect(getCells(container).every((cell) => cell.dataset.conflict === undefined)).toBe(true);
    vi.advanceTimersByTime(1999);
    expect(getCells(container).every((cell) => cell.dataset.conflict === undefined)).toBe(true);
    vi.advanceTimersByTime(1);

    for (const index of [0, 2, 4, 5]) {
      expect(getCells(container)[index].dataset.conflict).toBe('true');
      expect(getCells(container)[index].getAttribute('aria-description')).toContain(
        'Anzahlkonflikt in Zeile 1',
      );
    }
    expect(status.dataset.kind).toBe('conflict');
    expect(status.textContent).toContain('Anzahlkonflikt');
  });

  it('zeigt den Abschluss sofort und behält ihn ohne weiteren Konflikt-Timer', () => {
    const initialCells = createSolvedCells({ rows: 6, columns: 6 });
    initialCells[0] = 'empty';
    const { container, status } = setup(createPuzzle(initialCells));

    getCells(container)[0].dispatch('click');

    expect(status.dataset.kind).toBe('complete');
    expect(status.textContent).toContain('Gelöst');
    expect(container.dataset.complete).toBe('true');
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(2000);
    expect(status.dataset.kind).toBe('complete');

    getCells(container)[0].dispatch('click');
    expect(container.dataset.complete).toBeUndefined();
    expect(status.dataset.kind).toBe('pending');
  });

  it('räumt Abschluss, Timer und DOM beim Destroy auf', () => {
    const initialCells = createSolvedCells({ rows: 6, columns: 6 });
    initialCells[0] = 'empty';
    const { container, status, controller } = setup(createPuzzle(initialCells));
    getCells(container)[0].dispatch('click');
    expect(container.dataset.complete).toBe('true');

    controller.destroy();

    expect(container.dataset.complete).toBeUndefined();
    expect(container.children).toHaveLength(0);
    expect(status.textContent).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });
});
