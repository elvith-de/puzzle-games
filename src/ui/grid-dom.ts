import type { CellValue, Puzzle } from '../game/types';
import { createGridCellViews } from './grid';
import type { GridCellView } from './grid';

export type CellClickHandler = (index: number) => void;

function getKeyboardTarget(
  event: KeyboardEvent,
  index: number,
  rows: number,
  columns: number,
): number | undefined {
  const row = Math.floor(index / columns);
  const column = index % columns;
  const lastIndex = rows * columns - 1;
  switch (event.key) {
    case 'ArrowLeft':
      return column > 0 ? index - 1 : index;
    case 'ArrowRight':
      return column < columns - 1 ? index + 1 : index;
    case 'ArrowUp':
      return row > 0 ? index - columns : index;
    case 'ArrowDown':
      return row < rows - 1 ? index + columns : index;
    case 'Home':
      return event.ctrlKey ? 0 : row * columns;
    case 'End':
      return event.ctrlKey ? lastIndex : row * columns + columns - 1;
    default:
      return undefined;
  }
}

function installKeyboardNavigation(
  elements: HTMLButtonElement[],
  rows: number,
  columns: number,
): void {
  const setActiveCell = (activeIndex: number): void => {
    elements.forEach((cell, index) => {
      cell.tabIndex = index === activeIndex ? 0 : -1;
    });
  };

  elements.forEach((cell, index) => {
    cell.addEventListener('focus', () => setActiveCell(index));
    cell.addEventListener('keydown', (event) => {
      const target = getKeyboardTarget(event, index, rows, columns);
      if (target === undefined) {
        return;
      }
      event.preventDefault();
      setActiveCell(target);
      elements[target]?.focus({ preventScroll: true });
    });
  });
  setActiveCell(0);
}

function updateCellElement(cell: HTMLButtonElement, view: GridCellView): void {
  cell.dataset.cellIndex = String(view.index);
  cell.dataset.value = view.value;
  cell.dataset.given = String(view.given);
  cell.setAttribute(
    'aria-label',
    `${view.label}${view.given ? '' : ', aktivieren mit Enter oder Leertaste'}`,
  );
  if (view.given) {
    cell.setAttribute('aria-disabled', 'true');
  } else {
    cell.removeAttribute('aria-disabled');
  }
  const symbol = cell.children[0];
  const marker = cell.children[1];
  if (symbol) {
    symbol.textContent = view.symbol;
  }
  if (marker) {
    marker.textContent = view.given ? '•' : '';
  }
}

export function renderGrid(
  container: HTMLElement,
  puzzle: Puzzle,
  cells: readonly CellValue[] = puzzle.initialCells,
  onCellClick?: CellClickHandler,
): HTMLButtonElement[] {
  const scroll = document.createElement('div');
  scroll.className = 'grid-scroll';
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Binairo-Spielfeld, bei Bedarf horizontal scrollbar');
  scroll.tabIndex = 0;

  const grid = document.createElement('div');
  grid.className = 'binairo-grid';
  grid.setAttribute('role', 'group');
  grid.setAttribute(
    'aria-label',
    `Binairo mit ${puzzle.rows} Zeilen und ${puzzle.columns} Spalten`,
  );
  grid.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown ArrowLeft ArrowRight Home End');
  grid.style.setProperty('--grid-rows', String(puzzle.rows));
  grid.style.setProperty('--grid-columns', String(puzzle.columns));
  const elements: HTMLButtonElement[] = [];

  for (const view of createGridCellViews(puzzle, cells)) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'grid-cell';
    if (onCellClick) {
      cell.addEventListener('click', () => onCellClick(view.index));
    }

    const symbol = document.createElement('span');
    symbol.className = 'cell-symbol';
    symbol.setAttribute('aria-hidden', 'true');

    const marker = document.createElement('span');
    marker.className = 'cell-marker';
    marker.setAttribute('aria-hidden', 'true');

    cell.append(symbol, marker);
    updateCellElement(cell, view);
    grid.append(cell);
    elements.push(cell);
  }

  scroll.append(grid);
  container.replaceChildren(scroll);
  installKeyboardNavigation(elements, puzzle.rows, puzzle.columns);
  return elements;
}

export function updateGridCell(
  elements: readonly HTMLButtonElement[],
  puzzle: Puzzle,
  cells: readonly CellValue[],
  index: number,
): void {
  const cell = elements[index];
  const view = createGridCellViews(puzzle, cells)[index];
  if (!cell || !view) {
    throw new RangeError(`Unbekannter Zellenindex: ${index}`);
  }
  updateCellElement(cell, view);
}
