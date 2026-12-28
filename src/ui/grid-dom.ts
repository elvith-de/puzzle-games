import type { CellValue, Puzzle } from '../game/types';
import { createGridCellViews } from './grid';

export type CellClickHandler = (index: number) => void;

export function renderGrid(
  container: HTMLElement,
  puzzle: Puzzle,
  cells: readonly CellValue[] = puzzle.initialCells,
  onCellClick?: CellClickHandler,
): HTMLButtonElement[] {
  const scroll = document.createElement('div');
  scroll.className = 'grid-scroll';
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Horizontal scrollbares Binairo-Spielfeld');
  scroll.tabIndex = 0;

  const grid = document.createElement('div');
  grid.className = 'binairo-grid';
  grid.setAttribute('role', 'grid');
  grid.setAttribute(
    'aria-label',
    `Binairo mit ${puzzle.rows} Zeilen und ${puzzle.columns} Spalten`,
  );
  grid.style.setProperty('--grid-rows', String(puzzle.rows));
  grid.style.setProperty('--grid-columns', String(puzzle.columns));
  const elements: HTMLButtonElement[] = [];

  for (const view of createGridCellViews(puzzle, cells)) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'grid-cell';
    cell.dataset.cellIndex = String(view.index);
    cell.dataset.value = view.value;
    cell.dataset.given = String(view.given);
    cell.setAttribute('role', 'gridcell');
    cell.setAttribute('aria-label', view.label);
    cell.setAttribute('aria-rowindex', String(view.row + 1));
    cell.setAttribute('aria-colindex', String(view.column + 1));
    if (view.given) {
      cell.setAttribute('aria-disabled', 'true');
    }
    if (onCellClick) {
      cell.addEventListener('click', () => onCellClick(view.index));
    }

    const symbol = document.createElement('span');
    symbol.className = 'cell-symbol';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = view.symbol;

    const marker = document.createElement('span');
    marker.className = 'cell-marker';
    marker.setAttribute('aria-hidden', 'true');
    marker.textContent = view.given ? '•' : '';

    cell.append(symbol, marker);
    grid.append(cell);
    elements.push(cell);
  }

  scroll.append(grid);
  container.replaceChildren(scroll);
  return elements;
}
