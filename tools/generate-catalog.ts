import { getGridFormats } from '../src/game/rules';
import type { Difficulty, GridFormat, Puzzle } from '../src/game/types';
import {
  CATALOG_DIFFICULTIES,
  CATALOG_VERSION,
  getGroupStem,
  getPuzzleId,
  serializeCatalog,
} from './catalog-types';
import type { CatalogFile, CatalogGroup, CatalogIndex, CatalogOptions } from './catalog-types';
import { generatePuzzle } from './generator';

const MAX_SEED_ATTEMPTS = 32;

type CatalogProgress = (completedGroups: number, totalGroups: number) => void;

function generateUniquePuzzle(
  format: GridFormat,
  difficulty: Difficulty,
  index: number,
  stem: string,
  seedPrefix: string,
  signatures: Set<string>,
): Puzzle {
  for (let seedAttempt = 0; seedAttempt < MAX_SEED_ATTEMPTS; seedAttempt += 1) {
    const suffix = seedAttempt === 0 ? '' : `:retry-${seedAttempt}`;
    const seed = `${seedPrefix}:${stem}:${index}${suffix}`;

    try {
      const generated = generatePuzzle(format, difficulty, seed);
      const candidate: Puzzle = {
        id: getPuzzleId(stem, index),
        rows: format.rows,
        columns: format.columns,
        difficulty,
        initialCells: generated.puzzle.initialCells,
      };
      const signature = candidate.initialCells.join('|');

      if (!signatures.has(signature)) {
        signatures.add(signature);
        return candidate;
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('Kein gültiges ')) {
        continue;
      }
      throw error;
    }
  }

  throw new Error(`Kein gültiges und eindeutiges Rätsel für ${stem}-${index} gefunden.`);
}

export function generateCatalogFiles(
  options: CatalogOptions = {},
  onProgress?: CatalogProgress,
): CatalogFile[] {
  const formats = options.formats ?? getGridFormats();
  const puzzlesPerGroup = options.puzzlesPerGroup ?? 10;
  const seedPrefix = options.seedPrefix ?? 'catalog-v1';

  if (formats.length === 0) {
    throw new RangeError('Der Katalog benötigt mindestens ein Format.');
  }
  if (!Number.isInteger(puzzlesPerGroup) || puzzlesPerGroup < 1) {
    throw new RangeError('puzzlesPerGroup muss eine positive ganze Zahl sein.');
  }
  if (seedPrefix.length === 0) {
    throw new RangeError('seedPrefix darf nicht leer sein.');
  }

  const formatKeys = new Set<string>();
  const groups: CatalogGroup[] = [];
  const files: CatalogFile[] = [];
  const totalGroups = formats.length * CATALOG_DIFFICULTIES.length;

  for (const format of formats) {
    const formatKey = `${format.rows}x${format.columns}`;
    if (formatKeys.has(formatKey)) {
      throw new RangeError(`Doppeltes Format: ${formatKey}`);
    }
    formatKeys.add(formatKey);

    for (const difficulty of CATALOG_DIFFICULTIES) {
      const stem = getGroupStem(format, difficulty);
      const signatures = new Set<string>();
      const puzzles: Puzzle[] = [];

      for (let index = 0; index < puzzlesPerGroup; index += 1) {
        puzzles.push(
          generateUniquePuzzle(format, difficulty, index, stem, seedPrefix, signatures),
        );
      }

      const file = `${stem}.json`;
      groups.push({
        rows: format.rows,
        columns: format.columns,
        difficulty,
        file,
        count: puzzlesPerGroup,
      });
      files.push({ path: file, content: serializeCatalog(puzzles) });
      onProgress?.(groups.length, totalGroups);
    }
  }

  const index: CatalogIndex = {
    version: CATALOG_VERSION,
    puzzleCount: groups.reduce((total, group) => total + group.count, 0),
    groups,
  };
  files.unshift({ path: 'index.json', content: serializeCatalog(index) });
  return files;
}
