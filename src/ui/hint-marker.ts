import { getCellIndex } from '../game/rules';
import type { LogicalDeduction } from '../game/logical-solver';
import type { CellSymbol, Puzzle } from '../game/types';

export interface HintMarker {
  cell: HTMLButtonElement;
  element: HTMLSpanElement;
  originalLabel: string | undefined;
}

export function getHintSymbolLabel(symbol: CellSymbol): string {
  return symbol === 'caterpillar' ? 'Raupe' : 'Schmetterling';
}

function getHintSymbol(symbol: CellSymbol): string {
  return symbol === 'caterpillar' ? '🐛' : '🦋';
}

export function clearHintMarker(marker: HintMarker | undefined): void {
  if (!marker) {
    return;
  }
  marker.cell.removeChild(marker.element);
  delete marker.cell.dataset.hint;
  if (marker.originalLabel === undefined) {
    marker.cell.removeAttribute('aria-label');
  } else {
    marker.cell.setAttribute('aria-label', marker.originalLabel);
  }
}

export function markHint(
  current: HintMarker | undefined,
  cellElements: readonly HTMLButtonElement[],
  puzzle: Puzzle,
  deduction: LogicalDeduction,
): HintMarker | undefined {
  clearHintMarker(current);
  const index = getCellIndex(puzzle, deduction.position);
  const cell = cellElements[index];
  if (!cell) {
    return undefined;
  }

  const originalLabel = cell.getAttribute('aria-label') ?? undefined;
  const element = document.createElement('span');
  element.className = 'cell-hint-symbol';
  element.setAttribute('aria-hidden', 'true');
  element.textContent = getHintSymbol(deduction.symbol);
  cell.append(element);
  cell.dataset.hint = 'true';
  const baseLabel = originalLabel ? `${originalLabel}. ` : '';
  cell.setAttribute(
    'aria-label',
    `${baseLabel}Hinweis: ${getHintSymbolLabel(deduction.symbol)}. ${deduction.explanation}`,
  );

  return { cell, element, originalLabel };
}
