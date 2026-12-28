import { describe, expect, it } from 'vitest';
import {
  createDemoPuzzle,
  createGridCellViews,
  getFormatOptions,
  parseFormat,
} from '../../src/ui/grid';

describe('Formatoptionen', () => {
  it('bietet alle 25 Formate und parst ihre Werte eindeutig', () => {
    const options = getFormatOptions();

    expect(options).toHaveLength(25);
    expect(options[0]).toMatchObject({ value: '6x6', label: '6×6' });
    expect(options.at(-1)).toMatchObject({ value: '14x14', label: '14×14' });
    for (const option of options) {
      expect(parseFormat(option.value)).toEqual(option.format);
    }
    expect(() => parseFormat('7x7')).toThrow(RangeError);
  });
});

describe('Grid-View-Models', () => {
  it('erstellt für alle 25 Formate vollständige Zellen und Labels', () => {
    for (const option of getFormatOptions()) {
      const puzzle = createDemoPuzzle(option.format);
      const views = createGridCellViews(puzzle);
      expect(views).toHaveLength(option.format.rows * option.format.columns);

      for (const view of views) {
        expect(view.index).toBe(view.row * option.format.columns + view.column);
        expect(view.given).toBe(puzzle.initialCells[view.index] !== 'empty');
        expect(view.label).toContain(`Zeile ${view.row + 1}, Spalte ${view.column + 1}`);
        expect(view.label).toContain(
          view.given ? 'Vorgabe' : view.value === 'empty' ? 'eigenes Feld' : 'eigener Eintrag',
        );
        expect(view.symbol).toBe(
          view.value === 'caterpillar' ? '🐛' : view.value === 'butterfly' ? '🦋' : '',
        );
      }
    }
  });

  it('unterscheidet Vorgaben und eigene Einträge im Label', () => {
    const puzzle = createDemoPuzzle({ rows: 6, columns: 6 });
    const cells = [...puzzle.initialCells];
    cells[0] = 'caterpillar';
    const views = createGridCellViews(puzzle, cells);
    const givenIndex = puzzle.initialCells.findIndex((value) => value !== 'empty');

    expect(views[0]).toMatchObject({
      given: false,
      value: 'caterpillar',
      symbol: '🐛',
      label: 'Zeile 1, Spalte 1: Raupe, eigener Eintrag',
    });
    expect(views[givenIndex].given).toBe(true);
    expect(views[givenIndex].label).toContain('Vorgabe');
  });

  it('weist eine falsche Zellenanzahl zurück', () => {
    const puzzle = createDemoPuzzle({ rows: 6, columns: 6 });
    expect(() => createGridCellViews(puzzle, puzzle.initialCells.slice(1))).toThrow(RangeError);
  });
});
