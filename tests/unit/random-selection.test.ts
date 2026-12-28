import { describe, expect, it } from 'vitest';
import { selectPuzzle } from '../../src/game/random-selection';

const puzzles = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

describe('selectPuzzle', () => {
  it('nutzt den injizierten Zufallswert deterministisch inklusive der Grenzen', () => {
    expect(selectPuzzle(puzzles, () => 0).id).toBe('a');
    expect(selectPuzzle(puzzles, () => 0.25).id).toBe('b');
    expect(selectPuzzle(puzzles, () => 0.999999).id).toBe('d');
  });

  it('schließt das zuletzt gespielte Rätsel aus, sofern Alternativen existieren', () => {
    expect(selectPuzzle(puzzles, () => 0, 'b').id).toBe('a');
    expect(selectPuzzle(puzzles, () => 0.999999, 'a').id).toBe('d');
    expect(selectPuzzle(puzzles, () => 0, 'nicht-vorhanden').id).toBe('a');
  });

  it('erlaubt die Wiederholung bei nur einem Rätsel', () => {
    expect(selectPuzzle([{ id: 'einzig' }], () => 0, 'einzig').id).toBe('einzig');
  });

  it('meldet eine leere Auswahl verständlich', () => {
    expect(() => selectPuzzle([], () => 0)).toThrow('Keine Rätsel zur Auswahl vorhanden.');
  });

  it.each([-0.01, 1, Number.NaN, Number.POSITIVE_INFINITY])(
    'weist den ungültigen Zufallswert %s zurück',
    (value) => {
      expect(() => selectPuzzle(puzzles, () => value)).toThrow(
        'Der Zufallswert muss zwischen 0 (inklusive) und 1 (exklusive) liegen.',
      );
    },
  );
});
