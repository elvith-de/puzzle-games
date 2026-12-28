import { getCandidateSymbols } from '../src/game/candidates';
import { getConflictReport, isSolved } from '../src/game/rules';
import type { CellSymbol, CellValue, GridFormat } from '../src/game/types';

interface NextCell {
  index: number;
  candidates: CellSymbol[];
}

function selectNextCell(cells: readonly CellValue[], format: GridFormat): NextCell | null {
  let best: NextCell | null = null;

  for (let index = 0; index < cells.length; index += 1) {
    if (cells[index] !== 'empty') {
      continue;
    }

    const position = {
      row: Math.floor(index / format.columns),
      column: index % format.columns,
    };
    const candidates = getCandidateSymbols(cells, format, position);
    if (candidates.length === 0) {
      return { index, candidates };
    }
    if (best === null || candidates.length < best.candidates.length) {
      best = { index, candidates };
    }
  }

  return best;
}

export function findSolutions(
  cells: readonly CellValue[],
  format: GridFormat,
  limit = 2,
): CellValue[][] {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('Das Lösungslimit muss eine positive ganze Zahl sein.');
  }

  const initialReport = getConflictReport(cells, format);
  if (initialReport.adjacencyPositions.length > 0 || initialReport.countConflicts.length > 0) {
    return [];
  }

  const working = [...cells];
  const solutions: CellValue[][] = [];

  const search = (): void => {
    if (solutions.length >= limit) {
      return;
    }

    const next = selectNextCell(working, format);
    if (next === null) {
      if (isSolved(working, format)) {
        solutions.push([...working]);
      }
      return;
    }

    for (const symbol of next.candidates) {
      working[next.index] = symbol;
      search();
      working[next.index] = 'empty';
      if (solutions.length >= limit) {
        return;
      }
    }
  };

  search();
  return solutions;
}
