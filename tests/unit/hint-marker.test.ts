import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogicalDeduction } from '../../src/game/logical-solver';
import type { CellSymbol, CellValue, Puzzle } from '../../src/game/types';
import { clearHintMarker, markHint } from '../../src/ui/hint-marker';
import { renderGrid } from '../../src/ui/grid-dom';
import { FakeElement } from './dom-helpers';

const puzzle: Puzzle = {
  id: 'hint-marker-test',
  rows: 6,
  columns: 6,
  difficulty: 'leicht',
  initialCells: Array<CellValue>(36).fill('empty'),
};

function setup(): {
  cells: FakeElement[];
  domCells: HTMLButtonElement[];
} {
  const container = new FakeElement('section');
  const domCells = renderGrid(container as unknown as HTMLElement, puzzle);
  return { cells: domCells as unknown as FakeElement[], domCells };
}

function deduction(column: number, symbol: CellSymbol): LogicalDeduction {
  return {
    position: { row: 0, column },
    symbol,
    technique: 'count',
    explanation: 'Die Testregel erzwingt dieses Symbol.',
  };
}

function hintElements(cell: FakeElement): FakeElement[] {
  return cell.children.filter((child) => child.className === 'cell-hint-symbol');
}

describe('Hint-Marker', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: (tagName: string) => new FakeElement(tagName),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('markiert Ziel und Symbol ohne den Zellwert zu ändern und stellt alles beim Clear her', () => {
    const { cells, domCells } = setup();
    const originalLabel = cells[1].getAttribute('aria-label');

    const marker = markHint(undefined, domCells, puzzle, deduction(1, 'butterfly'));

    expect(cells[1].dataset.value).toBe('empty');
    expect(cells[1].dataset.hint).toBe('true');
    expect(hintElements(cells[1])).toHaveLength(1);
    expect(hintElements(cells[1])[0].textContent).toBe('🦋');
    expect(hintElements(cells[1])[0].getAttribute('aria-hidden')).toBe('true');
    expect(cells[1].getAttribute('aria-label')).toBe(
      `${originalLabel}. Hinweis: Schmetterling. Die Testregel erzwingt dieses Symbol.`,
    );
    expect(cells[0].dataset.hint).toBeUndefined();

    clearHintMarker(marker);
    expect(cells[1].dataset.hint).toBeUndefined();
    expect(hintElements(cells[1])).toHaveLength(0);
    expect(cells[1].getAttribute('aria-label')).toBe(originalLabel);
  });

  it('ersetzt einen vorherigen Marker vollständig', () => {
    const { cells, domCells } = setup();
    const firstLabel = cells[1].getAttribute('aria-label');
    const first = markHint(undefined, domCells, puzzle, deduction(1, 'butterfly'));

    markHint(first, domCells, puzzle, deduction(2, 'caterpillar'));

    expect(cells[1].dataset.hint).toBeUndefined();
    expect(cells[1].getAttribute('aria-label')).toBe(firstLabel);
    expect(hintElements(cells[1])).toHaveLength(0);
    expect(cells[2].dataset.hint).toBe('true');
    expect(hintElements(cells[2])).toHaveLength(1);
    expect(hintElements(cells[2])[0].textContent).toBe('🐛');
  });
});
