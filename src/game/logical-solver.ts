import { getOtherSymbol } from './candidates';
import { getCellIndex, getConflictReport, getLineValues, isSolved } from './rules';
import { CELL_SYMBOLS } from './types';
import type {
  CellSymbol,
  CellValue,
  GridFormat,
  LineOrientation,
  Position,
} from './types';

export type LogicalTechnique = 'count' | 'adjacent-pair' | 'split-pair' | 'cross-elimination';

export interface LogicalDeduction {
  position: Position;
  symbol: CellSymbol;
  technique: LogicalTechnique;
  explanation: string;
}

export interface LogicalSolutionResult {
  status: 'solved' | 'stuck' | 'invalid';
  cells: readonly CellValue[];
  steps: readonly LogicalDeduction[];
}

export interface LogicalProgressResult extends LogicalSolutionResult {
  depth: number;
}

interface LineEntry {
  position: Position;
  value: CellValue;
}

interface LogicalAnalysis {
  deductions: LogicalDeduction[];
  contradiction: boolean;
}

function symbolLabel(symbol: CellSymbol): string {
  return symbol === 'caterpillar' ? '🐛' : '🦋';
}

function getLineEntries(
  cells: readonly CellValue[],
  format: GridFormat,
  orientation: LineOrientation,
  index: number,
): LineEntry[] {
  const values = getLineValues(cells, format, orientation, index);
  return values.map((value, offset) => ({
    position:
      orientation === 'row'
        ? { row: index, column: offset }
        : { row: offset, column: index },
    value,
  }));
}

function deduction(
  position: Position,
  symbol: CellSymbol,
  technique: LogicalTechnique,
  explanation: string,
): LogicalDeduction {
  return { position, symbol, technique, explanation };
}

function findCountDeductions(cells: readonly CellValue[], format: GridFormat): LogicalDeduction[] {
  const deductions: LogicalDeduction[] = [];
  const orientations: LineOrientation[] = ['row', 'column'];

  for (const orientation of orientations) {
    const lineCount = orientation === 'row' ? format.rows : format.columns;
    for (let index = 0; index < lineCount; index += 1) {
      const entries = getLineEntries(cells, format, orientation, index);
      const limit = entries.length / 2;

      for (const symbol of CELL_SYMBOLS) {
        const count = entries.filter((entry) => entry.value === symbol).length;
        if (count !== limit) {
          continue;
        }

        const required = getOtherSymbol(symbol);
        for (const entry of entries) {
          if (entry.value === 'empty') {
            const lineName = orientation === 'row' ? 'Zeile' : 'Spalte';
            deductions.push(
              deduction(
                entry.position,
                required,
                'count',
                `In ${lineName} ${index + 1} sind bereits ${limit} ${symbolLabel(symbol)} vorhanden; hier muss ${symbolLabel(required)} stehen.`,
              ),
            );
          }
        }
      }
    }
  }

  return deductions;
}

function findAdjacentPairDeductions(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalDeduction[] {
  const deductions: LogicalDeduction[] = [];
  const orientations: LineOrientation[] = ['row', 'column'];

  for (const orientation of orientations) {
    const lineCount = orientation === 'row' ? format.rows : format.columns;
    for (let index = 0; index < lineCount; index += 1) {
      const entries = getLineEntries(cells, format, orientation, index);
      for (let offset = 0; offset < entries.length - 1; offset += 1) {
        const symbol = entries[offset].value;
        if (symbol === 'empty' || symbol !== entries[offset + 1].value) {
          continue;
        }

        for (const target of [offset - 1, offset + 2]) {
          if (target < 0 || target >= entries.length || entries[target].value !== 'empty') {
            continue;
          }
          const required = getOtherSymbol(symbol);
          deductions.push(
            deduction(
              entries[target].position,
              required,
              'adjacent-pair',
              `Zwei benachbarte ${symbolLabel(symbol)} erzwingen hier ${symbolLabel(required)}.`,
            ),
          );
        }
      }
    }
  }

  return deductions;
}

function findSplitPairDeductions(cells: readonly CellValue[], format: GridFormat): LogicalDeduction[] {
  const deductions: LogicalDeduction[] = [];
  const orientations: LineOrientation[] = ['row', 'column'];

  for (const orientation of orientations) {
    const lineCount = orientation === 'row' ? format.rows : format.columns;
    for (let index = 0; index < lineCount; index += 1) {
      const entries = getLineEntries(cells, format, orientation, index);
      for (let offset = 0; offset < entries.length - 2; offset += 1) {
        const symbol = entries[offset].value;
        if (
          symbol === 'empty' ||
          symbol !== entries[offset + 2].value ||
          entries[offset + 1].value !== 'empty'
        ) {
          continue;
        }

        const required = getOtherSymbol(symbol);
        deductions.push(
          deduction(
            entries[offset + 1].position,
            required,
            'split-pair',
            `Das Muster ${symbolLabel(symbol)} – leer – ${symbolLabel(symbol)} erzwingt ${symbolLabel(required)} in der Mitte.`,
          ),
        );
      }
    }
  }

  return deductions;
}

function hasTripleAt(values: readonly CellValue[], index: number): boolean {
  const firstStart = Math.max(0, index - 2);
  const lastStart = Math.min(index, values.length - 3);

  for (let start = firstStart; start <= lastStart; start += 1) {
    const symbol = values[start];
    if (symbol !== 'empty' && symbol === values[start + 1] && symbol === values[start + 2]) {
      return true;
    }
  }

  return false;
}

function getLinePossibilities(values: readonly CellValue[]): Set<CellSymbol>[] {
  const possibilities = values.map(() => new Set<CellSymbol>());
  const working = [...values];
  const limit = values.length / 2;

  const visit = (index: number, caterpillarCount: number, butterflyCount: number): void => {
    if (caterpillarCount > limit || butterflyCount > limit) {
      return;
    }

    if (index === values.length) {
      if (caterpillarCount === limit && butterflyCount === limit) {
        for (let cellIndex = 0; cellIndex < values.length; cellIndex += 1) {
          const value = working[cellIndex];
          if (values[cellIndex] === 'empty' && value !== 'empty') {
            possibilities[cellIndex].add(value);
          }
        }
      }
      return;
    }

    const current = working[index];
    if (current !== 'empty') {
      visit(
        index + 1,
        caterpillarCount + (current === 'caterpillar' ? 1 : 0),
        butterflyCount + (current === 'butterfly' ? 1 : 0),
      );
      return;
    }

    for (const symbol of CELL_SYMBOLS) {
      working[index] = symbol;
      if (!hasTripleAt(working, index)) {
        visit(
          index + 1,
          caterpillarCount + (symbol === 'caterpillar' ? 1 : 0),
          butterflyCount + (symbol === 'butterfly' ? 1 : 0),
        );
      }
    }
    working[index] = 'empty';
  };

  visit(0, 0, 0);
  return possibilities;
}

function analyzeCrossElimination(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalAnalysis {
  const rowPossibilities = Array.from({ length: format.rows }, (_, row) =>
    getLinePossibilities(getLineValues(cells, format, 'row', row)),
  );
  const columnPossibilities = Array.from({ length: format.columns }, (_, column) =>
    getLinePossibilities(getLineValues(cells, format, 'column', column)),
  );
  const deductions: LogicalDeduction[] = [];
  let contradiction = false;

  for (let row = 0; row < format.rows; row += 1) {
    for (let column = 0; column < format.columns; column += 1) {
      const position = { row, column };
      if (cells[getCellIndex(format, position)] !== 'empty') {
        continue;
      }

      const rowSet = rowPossibilities[row][column];
      const columnSet = columnPossibilities[column][row];
      const candidates = CELL_SYMBOLS.filter(
        (symbol) => rowSet.has(symbol) && columnSet.has(symbol),
      );

      if (candidates.length === 0) {
        contradiction = true;
        continue;
      }
      if (candidates.length === 1) {
        const symbol = candidates[0];
        deductions.push(
          deduction(
            position,
            symbol,
            'cross-elimination',
            `Die gültigen Ergänzungen von Zeile und Spalte lassen hier nur ${symbolLabel(symbol)} zu.`,
          ),
        );
      }
    }
  }

  return { deductions, contradiction };
}

function analyzeLogicalState(cells: readonly CellValue[], format: GridFormat): LogicalAnalysis {
  const report = getConflictReport(cells, format);
  if (report.adjacencyPositions.length > 0 || report.countConflicts.length > 0) {
    return { deductions: [], contradiction: true };
  }

  const cross = analyzeCrossElimination(cells, format);
  return {
    deductions: [
      ...findCountDeductions(cells, format),
      ...findAdjacentPairDeductions(cells, format),
      ...findSplitPairDeductions(cells, format),
      ...cross.deductions,
    ],
    contradiction: cross.contradiction,
  };
}

export function getLogicalDeductions(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalDeduction[] {
  const analysis = analyzeLogicalState(cells, format);
  return analysis.contradiction ? [] : analysis.deductions;
}

export function getLogicalNextStep(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalDeduction | null {
  return getLogicalDeductions(cells, format)[0] ?? null;
}

export function solveLogically(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalSolutionResult {
  const working = [...cells];
  const steps: LogicalDeduction[] = [];

  while (true) {
    const analysis = analyzeLogicalState(working, format);
    if (analysis.contradiction) {
      return { status: 'invalid', cells: working, steps };
    }

    const next = analysis.deductions[0];
    if (!next) {
      break;
    }

    working[getCellIndex(format, next.position)] = next.symbol;
    steps.push(next);
  }

  if (working.some((value) => value === 'empty')) {
    return { status: 'stuck', cells: working, steps };
  }

  return {
    status: isSolved(working, format) ? 'solved' : 'invalid',
    cells: working,
    steps,
  };
}

export function solveInRounds(
  cells: readonly CellValue[],
  format: GridFormat,
): LogicalProgressResult {
  const working = [...cells];
  const steps: LogicalDeduction[] = [];
  let depth = 0;

  while (true) {
    const analysis = analyzeLogicalState(working, format);
    if (analysis.contradiction) {
      return { status: 'invalid', cells: working, steps, depth };
    }

    const basicDeductions = analysis.deductions.filter(
      (next) => next.technique !== 'cross-elimination',
    );
    const availableDeductions =
      basicDeductions.length > 0 ? basicDeductions : analysis.deductions;
    const uniqueDeductions = new Map<string, LogicalDeduction>();
    for (const next of availableDeductions) {
      const key = `${next.position.row}:${next.position.column}`;
      if (!uniqueDeductions.has(key)) {
        uniqueDeductions.set(key, next);
      }
    }

    if (uniqueDeductions.size === 0) {
      break;
    }

    for (const next of uniqueDeductions.values()) {
      working[getCellIndex(format, next.position)] = next.symbol;
      steps.push(next);
    }
    depth += 1;
  }

  if (working.some((value) => value === 'empty')) {
    return { status: 'stuck', cells: working, steps, depth };
  }

  return {
    status: isSolved(working, format) ? 'solved' : 'invalid',
    cells: working,
    steps,
    depth,
  };
}
