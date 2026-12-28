import { describe, expect, it } from 'vitest';
import {
  getLogicalDeductions,
  getLogicalNextStep,
  solveInRounds,
  solveLogically,
} from '../../src/game/logical-solver';
import type { LogicalTechnique } from '../../src/game/logical-solver';
import type { GridFormat } from '../../src/game/types';
import {
  butterfly,
  caterpillar,
  createEmptyCells,
  createSolvedCells,
  setCell,
} from './solver-helpers';

const format: GridFormat = { rows: 6, columns: 6 };
const techniques: LogicalTechnique[] = [
  'count',
  'adjacent-pair',
  'split-pair',
  'cross-elimination',
];

describe('logische Techniken', () => {
  it('findet eine Anzahl-Ergänzung', () => {
    const cells = createEmptyCells(format);
    for (const column of [0, 2, 4]) {
      setCell(cells, format, 0, column, caterpillar);
    }

    expect(getLogicalDeductions(cells, format)).toContainEqual(
      expect.objectContaining({
        position: { row: 0, column: 1 },
        symbol: butterfly,
        technique: 'count',
      }),
    );
  });

  it('findet den Abschluss eines benachbarten Paars', () => {
    const cells = createEmptyCells(format);
    setCell(cells, format, 0, 0, caterpillar);
    setCell(cells, format, 0, 1, caterpillar);

    expect(getLogicalDeductions(cells, format)).toContainEqual(
      expect.objectContaining({
        position: { row: 0, column: 2 },
        symbol: butterfly,
        technique: 'adjacent-pair',
      }),
    );
  });

  it('findet die Mitte eines geteilten Paars', () => {
    const cells = createEmptyCells(format);
    setCell(cells, format, 0, 0, caterpillar);
    setCell(cells, format, 0, 2, caterpillar);

    expect(getLogicalDeductions(cells, format)).toContainEqual(
      expect.objectContaining({
        position: { row: 0, column: 1 },
        symbol: butterfly,
        technique: 'split-pair',
      }),
    );
  });

  it('findet eine fortgeschrittene Zeilen- und Spaltenelimination ohne Basis-Hinweis', () => {
    const cells = createEmptyCells(format);
    setCell(cells, format, 0, 0, caterpillar);
    setCell(cells, format, 0, 1, caterpillar);
    setCell(cells, format, 0, 2, butterfly);

    const deductions = getLogicalDeductions(cells, format);
    expect(
      deductions.filter((entry) => entry.technique !== 'cross-elimination'),
    ).toEqual([]);
    expect(deductions).toContainEqual(
      expect.objectContaining({
        position: { row: 0, column: 5 },
        symbol: butterfly,
        technique: 'cross-elimination',
      }),
    );
  });

  it.each(techniques)('findet auf einem leeren Feld keine %s-Deduktion', (technique) => {
    const deductions = getLogicalDeductions(createEmptyCells(format), format);
    expect(deductions.filter((entry) => entry.technique === technique)).toEqual([]);
  });
});

describe('logischer Lösungslauf', () => {
  it('liefert einen erklärten nächsten Schritt ohne die Eingabe zu verändern', () => {
    const cells = createEmptyCells(format);
    for (const column of [0, 2, 4]) {
      setCell(cells, format, 0, column, caterpillar);
    }
    const before = [...cells];

    const next = getLogicalNextStep(cells, format);

    expect(next).toMatchObject({
      position: { row: 0, column: 1 },
      symbol: butterfly,
      technique: 'count',
    });
    expect(next?.explanation).toContain('Zeile 1');
    expect(cells).toEqual(before);
  });

  it('löst mehrere erzwungene Schritte bis zur vollständigen Lösung', () => {
    const solved = createSolvedCells(format);
    const cells = [...solved];
    setCell(cells, format, 0, 0, 'empty');
    setCell(cells, format, 1, 1, 'empty');

    const result = solveLogically(cells, format);

    expect(result.status).toBe('solved');
    expect(result.steps).toHaveLength(2);
    expect(result.cells).toEqual(solved);
    for (const step of result.steps) {
      expect(step.explanation.length).toBeGreaterThan(0);
    }
  });

  it('rät auf einem leeren Feld nicht, sondern meldet einen Stillstand', () => {
    const cells = createEmptyCells(format);
    const result = solveLogically(cells, format);

    expect(result.status).toBe('stuck');
    expect(result.steps).toEqual([]);
    expect(result.cells).toEqual(cells);
  });

  it('meldet widersprüchliche Ausgangsdaten als ungültig', () => {
    const cells = createEmptyCells(format);
    for (let column = 0; column < 3; column += 1) {
      setCell(cells, format, 0, column, caterpillar);
    }

    const result = solveLogically(cells, format);
    expect(result.status).toBe('invalid');
    expect(getLogicalNextStep(cells, format)).toBeNull();
  });

  it('akzeptiert eine bereits vollständige gültige Lösung ohne zusätzliche Schritte', () => {
    const result = solveLogically(createSolvedCells(format), format);
    expect(result.status).toBe('solved');
    expect(result.steps).toEqual([]);
  });

  it('misst gleichzeitig verfügbare Zwangszüge als eine Runde', () => {
    const solved = createSolvedCells(format);
    const cells = [...solved];
    setCell(cells, format, 0, 0, 'empty');
    setCell(cells, format, 1, 1, 'empty');

    const result = solveInRounds(cells, format);

    expect(result.status).toBe('solved');
    expect(result.steps).toHaveLength(2);
    expect(result.depth).toBe(1);
    expect(result.cells).toEqual(solved);
  });
});
