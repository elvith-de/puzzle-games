import { solveInRounds } from '../src/game/logical-solver';
import type { CellValue, Difficulty, GridFormat } from '../src/game/types';

export interface DifficultyMetrics {
  difficulty: Difficulty | null;
  solved: boolean;
  givens: number;
  givenRatio: number;
  steps: number;
  depth: number;
  usesAdvanced: boolean;
}

function getMaximumShallowDepth(format: GridFormat): number {
  return Math.max(7, format.rows, format.columns);
}

export function measureDifficulty(
  cells: readonly CellValue[],
  format: GridFormat,
): DifficultyMetrics {
  const result = solveInRounds(cells, format);
  const givens = cells.filter((value) => value !== 'empty').length;
  const givenRatio = givens / cells.length;
  const usesAdvanced = result.steps.some((step) => step.technique === 'cross-elimination');
  const solved = result.status === 'solved';
  const maximumShallowDepth = getMaximumShallowDepth(format);
  let difficulty: Difficulty | null = null;

  if (solved && result.steps.length > 0) {
    if (
      !usesAdvanced &&
      givenRatio >= 0.45 &&
      givenRatio <= 0.75 &&
      result.depth <= maximumShallowDepth
    ) {
      difficulty = 'leicht';
    } else if (usesAdvanced && result.depth >= 3 && givenRatio <= 0.4) {
      difficulty = 'schwer';
    } else if (
      usesAdvanced &&
      result.depth <= maximumShallowDepth &&
      givenRatio >= 0.3 &&
      givenRatio <= 0.75
    ) {
      difficulty = 'mittel';
    }
  }

  return {
    difficulty,
    solved,
    givens,
    givenRatio,
    steps: result.steps.length,
    depth: result.depth,
    usesAdvanced,
  };
}
