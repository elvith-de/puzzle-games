import { describe, expect, it } from 'vitest';
import { solveLogically } from '../../src/game/logical-solver';
import type { Difficulty, GridFormat } from '../../src/game/types';
import { findSolutions } from '../../tools/complete-solver';
import {
  generatePuzzle,
  validateGeneratedPuzzle,
  validateLogicalPath,
} from '../../tools/generator';
import type { GeneratedPuzzle } from '../../tools/generator';
import { createEmptyCells } from './solver-helpers';

const difficulties: Difficulty[] = ['leicht', 'mittel', 'schwer'];
const formats: GridFormat[] = [
  { rows: 6, columns: 6 },
  { rows: 6, columns: 8 },
  { rows: 14, columns: 14 },
];
const cases = formats.flatMap((format) =>
  difficulties.map((difficulty) => ({
    format,
    difficulty,
    label: `${format.rows}x${format.columns} ${difficulty}`,
  })),
);

describe('generatePuzzle', () => {
  it.each(cases)('erzeugt ein valides Rätsel für $label', ({ format, difficulty }) => {
    const generated = generatePuzzle(
      format,
      difficulty,
      `test-${format.rows}x${format.columns}-${difficulty}`,
      { maxAttempts: 8 },
    );

    expect(generated.metrics.difficulty).toBe(difficulty);
    expect(generated.metrics.solved).toBe(true);
    expect(generated.puzzle.initialCells.some((value) => value === 'empty')).toBe(true);
    expect(findSolutions(generated.puzzle.initialCells, format, 2)).toHaveLength(1);
    expect(solveLogically(generated.puzzle.initialCells, format).status).toBe('solved');
    expect(validateLogicalPath(generated.puzzle, generated.solution, format)).toBe(true);
    expect(validateGeneratedPuzzle(generated, format)).toBe(true);
  }, 30000);

  it('erzeugt mit demselben Seed dasselbe Rätsel und dieselben Messwerte', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const first = generatePuzzle(format, 'leicht', 'repeatable', { maxAttempts: 8 });
    const second = generatePuzzle(format, 'leicht', 'repeatable', { maxAttempts: 8 });

    expect(second.puzzle).toEqual(first.puzzle);
    expect(second.solution).toEqual(first.solution);
    expect(second.metrics).toEqual(first.metrics);
  });

  it('weist einen mehrdeutigen Kandidaten in der Endvalidierung zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const generated = generatePuzzle(format, 'leicht', 'validation', { maxAttempts: 8 });
    const tampered: GeneratedPuzzle = {
      ...generated,
      puzzle: {
        ...generated.puzzle,
        initialCells: createEmptyCells(format),
      },
    };

    expect(validateGeneratedPuzzle(tampered, format)).toBe(false);
  });

  it('weist eine falsche Lösung im logischen Pfad zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const generated = generatePuzzle(format, 'leicht', 'path-validation', { maxAttempts: 8 });
    const wrongSolution = [...generated.solution];
    wrongSolution[0] = wrongSolution[0] === 'caterpillar' ? 'butterfly' : 'caterpillar';

    expect(validateLogicalPath(generated.puzzle, wrongSolution, format)).toBe(false);
  });

  it('weist falsche Arraylängen im logischen Pfad zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    const generated = generatePuzzle(format, 'leicht', 'length-validation', { maxAttempts: 8 });
    const tampered = {
      ...generated.puzzle,
      initialCells: generated.puzzle.initialCells.slice(1),
    };

    expect(validateLogicalPath(tampered, generated.solution, format)).toBe(false);
  });

  it('weist eine ungültige Attempt-Zahl zurück', () => {
    const format: GridFormat = { rows: 6, columns: 6 };
    expect(() => generatePuzzle(format, 'leicht', 'invalid', { maxAttempts: 0 })).toThrow(
      RangeError,
    );
  });
});
