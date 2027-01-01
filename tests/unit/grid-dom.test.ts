import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GridFormat } from '../../src/game/types';
import { createDemoPuzzle } from '../../src/ui/grid';
import { renderGrid } from '../../src/ui/grid-dom';
import { FakeElement } from './dom-helpers';

function render(format: GridFormat): { container: FakeElement; puzzle: ReturnType<typeof createDemoPuzzle> } {
  vi.stubGlobal('document', {
    createElement: (tagName: string) => new FakeElement(tagName),
  });
  const container = new FakeElement('section');
  const puzzle = createDemoPuzzle(format);
  renderGrid(container as unknown as HTMLElement, puzzle);
  return { container, puzzle };
}

describe('renderGrid', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rendert Grid-Attribute, ARIA-Labels und nicht farbliche Vorgabenmarkierungen', () => {
    const { container } = render({ rows: 6, columns: 8 });
    const scroll = container.children[0];
    const grid = scroll.children[0];
    const given = grid.children.find((cell) => cell.dataset.given === 'true');

    expect(scroll.getAttribute('role')).toBe('region');
    expect(scroll.getAttribute('aria-label')).toBe('Binairo-Spielfeld, bei Bedarf horizontal scrollbar');
    expect(scroll.tabIndex).toBe(0);
    expect(grid.getAttribute('role')).toBe('group');
    expect(grid.getAttribute('aria-keyshortcuts')).toContain('ArrowRight');
    expect(grid.style.properties.get('--grid-rows')).toBe('6');
    expect(grid.style.properties.get('--grid-columns')).toBe('8');
    expect(grid.children).toHaveLength(48);
    expect(given?.getAttribute('aria-disabled')).toBe('true');
    expect(given?.getAttribute('aria-label')).toContain('Vorgabe');
    expect(given?.children[1].textContent).toBe('•');
    const own = grid.children.find((cell) => cell.dataset.given === 'false');
    expect(own?.tagName).toBe('button');
    expect(own?.getAttribute('role')).toBeUndefined();
    expect(own?.getAttribute('aria-rowindex')).toBeUndefined();
    expect(own?.getAttribute('aria-label')).toContain('Enter oder Leertaste');
  });

  it('navigiert mit Roving-Tabindex, Pfeiltasten sowie Home und End', () => {
    const { container } = render({ rows: 6, columns: 8 });
    const cells = container.children[0].children[0].children;
    const dispatchKey = (index: number, key: string, ctrlKey = false): void => {
      const preventDefault = vi.fn();
      cells[index].dispatch('keydown', { key, ctrlKey, preventDefault });
      expect(preventDefault).toHaveBeenCalledTimes(1);
    };

    expect(cells[0].tabIndex).toBe(0);
    expect(cells.slice(1).every((cell) => cell.tabIndex === -1)).toBe(true);
    dispatchKey(0, 'ArrowRight');
    expect(cells[1].focused).toBe(true);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[1]]);
    dispatchKey(1, 'ArrowDown');
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[9]]);
    dispatchKey(9, 'Home');
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[8]]);
    dispatchKey(8, 'End');
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[15]]);
    dispatchKey(15, 'Home', true);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[0]]);
    dispatchKey(0, 'End', true);
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[47]]);
  });

  it('hält Fokus an Rastergrenzen und übernimmt direkten Fokus in den Tabindex', () => {
    const { container } = render({ rows: 6, columns: 8 });
    const cells = container.children[0].children[0].children;
    const preventDefault = vi.fn();

    cells[5].focus();
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[5]]);
    cells[0].focus();
    cells[0].dispatch('keydown', { key: 'ArrowLeft', preventDefault });
    cells[0].dispatch('keydown', { key: 'ArrowUp', preventDefault });
    expect(cells.filter((cell) => cell.tabIndex === 0)).toEqual([cells[0]]);
    expect(preventDefault).toHaveBeenCalledTimes(2);

    for (const key of ['Enter', ' ', 'a']) {
      const unhandledPreventDefault = vi.fn();
      cells[0].dispatch('keydown', { key, preventDefault: unhandledPreventDefault });
      expect(unhandledPreventDefault).not.toHaveBeenCalled();
    }
  });

  it('rendert auch das maximale Format mit allen 196 Zellen', () => {
    const { container } = render({ rows: 14, columns: 14 });
    const grid = container.children[0].children[0];

    expect(grid.children).toHaveLength(196);
    expect(grid.style.properties.get('--grid-rows')).toBe('14');
    expect(grid.style.properties.get('--grid-columns')).toBe('14');
  });
});
