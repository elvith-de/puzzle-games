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
    expect(scroll.tabIndex).toBe(0);
    expect(grid.getAttribute('role')).toBe('grid');
    expect(grid.style.properties.get('--grid-rows')).toBe('6');
    expect(grid.style.properties.get('--grid-columns')).toBe('8');
    expect(grid.children).toHaveLength(48);
    expect(given?.getAttribute('aria-disabled')).toBe('true');
    expect(given?.getAttribute('aria-label')).toContain('Vorgabe');
    expect(given?.children[1].textContent).toBe('•');
  });

  it('rendert auch das maximale Format mit allen 196 Zellen', () => {
    const { container } = render({ rows: 14, columns: 14 });
    const grid = container.children[0].children[0];

    expect(grid.children).toHaveLength(196);
    expect(grid.style.properties.get('--grid-rows')).toBe('14');
    expect(grid.style.properties.get('--grid-columns')).toBe('14');
  });
});
