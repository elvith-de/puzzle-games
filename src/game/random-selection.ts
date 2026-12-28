export interface SelectablePuzzle {
  id: string;
}

export function selectPuzzle<T extends SelectablePuzzle>(
  puzzles: readonly T[],
  random: () => number,
  previousId?: string,
): T {
  if (puzzles.length === 0) {
    throw new RangeError('Keine Rätsel zur Auswahl vorhanden.');
  }

  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError('Der Zufallswert muss zwischen 0 (inklusive) und 1 (exklusive) liegen.');
  }

  const withoutPrevious =
    previousId === undefined || puzzles.length === 1
      ? [...puzzles]
      : puzzles.filter((puzzle) => puzzle.id !== previousId);
  const candidates = withoutPrevious.length > 0 ? withoutPrevious : [...puzzles];
  const index = Math.floor(value * candidates.length);
  return candidates[index];
}
