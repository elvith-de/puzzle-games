import { beforeAll, describe, expect, it } from 'vitest';
import type { Puzzle } from '../../src/game/types';
import { CATALOG_VERSION, serializeCatalog } from '../../tools/catalog-types';
import type { CatalogFile, CatalogIndex, CatalogOptions } from '../../tools/catalog-types';
import { generateCatalogFiles } from '../../tools/generate-catalog';
import { validateCatalogFiles } from '../../tools/validate-catalog';

const options: CatalogOptions = {
  formats: [
    { rows: 6, columns: 6 },
    { rows: 6, columns: 8 },
  ],
  puzzlesPerGroup: 2,
  seedPrefix: 'catalog-test',
};

let files: CatalogFile[] = [];

function getFile(path: string): CatalogFile {
  const file = files.find((candidate) => candidate.path === path);
  if (!file) {
    throw new Error(`Testdatei fehlt: ${path}`);
  }
  return file;
}

describe('Kataloggenerierung', () => {
  beforeAll(() => {
    files = generateCatalogFiles(options);
  });

  it('erzeugt byte-identische und schematisch gültige Dateien', () => {
    const repeated = generateCatalogFiles(options);

    expect(repeated).toEqual(files);
    expect(validateCatalogFiles(files)).toEqual([]);
  });

  it('erzeugt stabile IDs und genau die indexierten Gruppen und Anzahlen', () => {
    const index = JSON.parse(getFile('index.json').content) as CatalogIndex;

    expect(index.version).toBe(CATALOG_VERSION);
    expect(index.puzzleCount).toBe(12);
    expect(index.groups).toHaveLength(6);

    for (const group of index.groups) {
      expect(group.count).toBe(2);
      const puzzles = JSON.parse(getFile(group.file).content) as Puzzle[];
      expect(puzzles).toHaveLength(group.count);

      for (const [puzzleIndex, puzzle] of puzzles.entries()) {
        const stem = group.file.replace('.json', '');
        expect(puzzle.id).toBe(`${stem}-${String(puzzleIndex).padStart(2, '0')}`);
        expect(puzzle.initialCells).toHaveLength(group.rows * group.columns);
        expect(Object.keys(puzzle).sort()).toEqual([
          'columns',
          'difficulty',
          'id',
          'initialCells',
          'rows',
        ]);
        expect(puzzle).not.toHaveProperty('solution');
      }
    }
  });

  it('erkennt fehlende, unerwartete und veränderte Dateien', () => {
    expect(validateCatalogFiles(files.slice(1))).toContain('index.json: Datei fehlt.');
    expect(
      validateCatalogFiles([...files, { path: 'extra.json', content: '{}\n' }]),
    ).toContain('extra.json: Unerwartete Datei.');

    const tampered = files.map((file) =>
      file.path === 'index.json'
        ? { ...file, content: file.content.replace('"puzzleCount": 12', '"puzzleCount": 13') }
        : file,
    );
    expect(validateCatalogFiles(tampered)).toContain(
      'index.json: puzzleCount 13 passt nicht zu 12.',
    );
  });

  it('weist öffentliche Lösungsdaten zurück', () => {
    const groupFile = files.find((file) => file.path !== 'index.json');
    if (!groupFile) {
      throw new Error('Testgruppe fehlt.');
    }
    const puzzles = JSON.parse(groupFile.content) as Array<Record<string, unknown>>;
    puzzles[0].solution = ['caterpillar'];

    const tampered = files.map((file) =>
      file.path === groupFile.path ? { ...file, content: serializeCatalog(puzzles) } : file,
    );
    const errors = validateCatalogFiles(tampered);

    expect(errors.some((error) => error.includes('Unerlaubte Felder: solution'))).toBe(true);
  });

  it('begrenzt problematische Lösungsraster-Suchen und nutzt deterministische Retries', () => {
    const regressionFiles = generateCatalogFiles({
      formats: [{ rows: 10, columns: 14 }],
      puzzlesPerGroup: 10,
      seedPrefix: 'catalog-v1',
    });
    const index = JSON.parse(regressionFiles[0].content) as CatalogIndex;

    expect(index.puzzleCount).toBe(30);
    expect(validateCatalogFiles(regressionFiles)).toEqual([]);
  }, 30000);

  it('weist ungültige Katalogoptionen zurück', () => {
    expect(() => generateCatalogFiles({ ...options, formats: [] })).toThrow(RangeError);
    expect(() => generateCatalogFiles({ ...options, puzzlesPerGroup: 0 })).toThrow(RangeError);
  });
});
