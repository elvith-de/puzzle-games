import { describe, expect, it } from 'vitest';
import { getPuzzleId } from '../../src/game/catalog';
import type { CatalogGroup, CatalogIndex } from '../../src/game/catalog';
import { createCatalogLoader } from '../../src/game/catalog-loader';
import type { FetchResponse } from '../../src/game/catalog-loader';
import { selectPuzzle } from '../../src/game/random-selection';
import type { CellValue, GridFormat, Puzzle } from '../../src/game/types';

const catalogFiles = import.meta.glob('../../public/catalog/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const format: GridFormat = { rows: 6, columns: 6 };
const group: CatalogGroup = {
  ...format,
  difficulty: 'leicht',
  file: 'r06-c06-leicht.json',
  count: 2,
};

function createPuzzle(index: number): Puzzle {
  const initialCells = Array<CellValue>(36).fill('empty');
  initialCells[0] = index === 0 ? 'caterpillar' : 'butterfly';
  return {
    id: getPuzzleId('r06-c06-leicht', index),
    ...format,
    difficulty: 'leicht',
    initialCells,
  };
}

function createIndex(count = 2): CatalogIndex {
  return {
    version: 1,
    puzzleCount: count,
    groups: [{ ...group, count }],
  };
}

function jsonResponse(value: unknown): FetchResponse {
  return {
    ok: true,
    status: 200,
    json: async () => value,
  };
}

describe('Katalog-Loader', () => {
  it('lädt Index und Gruppe nur einmal und entfernt abschließende Schrägstriche', async () => {
    const calls: string[] = [];
    const index = createIndex();
    const puzzles = [createPuzzle(0), createPuzzle(1)];
    const loader = createCatalogLoader({
      baseUrl: '/catalog///',
      fetch: async (input) => {
        calls.push(input);
        return jsonResponse(input.endsWith('index.json') ? index : puzzles);
      },
    });

    const [firstIndex, secondIndex] = await Promise.all([
      loader.getIndex(),
      loader.getIndex(),
    ]);
    const [firstGroup, secondGroup] = await Promise.all([
      loader.loadGroup(format, 'leicht'),
      loader.loadGroup(format, 'leicht'),
    ]);

    expect(firstIndex).toEqual(index);
    expect(secondIndex).toBe(firstIndex);
    expect(firstGroup).toEqual(puzzles);
    expect(secondGroup).toBe(firstGroup);
    expect(calls).toEqual(['/catalog/index.json', '/catalog/r06-c06-leicht.json']);
  });

  it('liefert für alle 75 echten Kataloggruppen ein passendes auswählbares Rätsel', async () => {
    const loader = createCatalogLoader({
      baseUrl: '/catalog',
      fetch: async (input) => {
        const path = input.slice('/catalog/'.length);
        const content = catalogFiles[`../../public/catalog/${path}`];
        if (content === undefined) {
          throw new Error(`Testdatei fehlt: ${path}`);
        }
        return jsonResponse(JSON.parse(content));
      },
    });

    const index = await loader.getIndex();
    expect(index.puzzleCount).toBe(750);
    expect(index.groups).toHaveLength(75);
    const combinations = new Set<string>();

    for (const catalogGroup of index.groups) {
      const puzzles = await loader.loadGroup(catalogGroup, catalogGroup.difficulty);
      const puzzle = selectPuzzle(puzzles, () => 0.42);
      expect(puzzles).toHaveLength(10);
      expect(puzzle.rows).toBe(catalogGroup.rows);
      expect(puzzle.columns).toBe(catalogGroup.columns);
      expect(puzzle.difficulty).toBe(catalogGroup.difficulty);
      expect(puzzle.initialCells).toHaveLength(catalogGroup.rows * catalogGroup.columns);
      combinations.add(`${puzzle.rows}x${puzzle.columns}:${puzzle.difficulty}`);
    }

    expect(combinations.size).toBe(75);
  });

  it('meldet Netzwerk-, HTTP- und JSON-Fehler mit Dateipfad auf Deutsch', async () => {
    const networkLoader = createCatalogLoader({
      fetch: async () => {
        throw new Error('offline');
      },
    });
    const httpLoader = createCatalogLoader({
      fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    });
    const jsonLoader = createCatalogLoader({
      fetch: async () => ({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('kaputt');
        },
      }),
    });

    await expect(networkLoader.getIndex()).rejects.toThrow(
      'Katalogdatei index.json konnte nicht geladen werden.',
    );
    await expect(httpLoader.getIndex()).rejects.toThrow(
      'Katalogdatei index.json: HTTP 503.',
    );
    await expect(jsonLoader.getIndex()).rejects.toThrow(
      'Katalogdatei index.json enthält ungültiges JSON.',
    );
  });

  it('weist inkonsistente Indexdaten und öffentliche Lösungsfelder zurück', async () => {
    const invalidIndexLoader = createCatalogLoader({
      fetch: async () => jsonResponse({ ...createIndex(), puzzleCount: 3 }),
    });
    await expect(invalidIndexLoader.getIndex()).rejects.toThrow(
      'index.json: puzzleCount 3 passt nicht zu 2.',
    );

    const invalidGroupLoader = createCatalogLoader({
      fetch: async (input) =>
        jsonResponse(
          input.endsWith('index.json')
            ? createIndex(1)
            : [{ ...createPuzzle(0), solution: ['caterpillar'] }],
        ),
    });
    await expect(invalidGroupLoader.loadGroup(format, 'leicht')).rejects.toThrow(
      'r06-c06-leicht.json[0]: Unerlaubte Felder: solution.',
    );
  });

  it('unterscheidet leere Gruppen und fehlende Kombinationen', async () => {
    const emptyLoader = createCatalogLoader({
      fetch: async (input) => jsonResponse(input.endsWith('index.json') ? createIndex(1) : []),
    });
    await expect(emptyLoader.loadGroup(format, 'leicht')).rejects.toMatchObject({
      name: 'CatalogEmptyError',
      message: 'r06-c06-leicht.json: Keine Rätsel vorhanden.',
    });

    const missingLoader = createCatalogLoader({
      fetch: async () => jsonResponse(createIndex()),
    });
    await expect(missingLoader.loadGroup({ rows: 6, columns: 8 }, 'schwer')).rejects.toMatchObject({
      name: 'CatalogEmptyError',
      message: 'Keine Rätsel für 6×8, schwer gefunden.',
    });
  });

  it('verwirft fehlgeschlagene Index- und Gruppen-Promises für einen Retry', async () => {
    const puzzles = [createPuzzle(0), createPuzzle(1)];
    let indexAttempts = 0;
    let groupAttempts = 0;
    const loader = createCatalogLoader({
      fetch: async (input) => {
        if (input.endsWith('index.json')) {
          indexAttempts += 1;
          if (indexAttempts === 1) {
            throw new Error('offline');
          }
          return jsonResponse(createIndex());
        }
        groupAttempts += 1;
        return jsonResponse(groupAttempts === 1 ? [] : puzzles);
      },
    });

    await expect(loader.getIndex()).rejects.toThrow('konnte nicht geladen werden');
    await expect(loader.loadGroup(format, 'leicht')).rejects.toThrow(
      'Keine Rätsel vorhanden',
    );
    await expect(loader.loadGroup(format, 'leicht')).resolves.toEqual(puzzles);
    expect(indexAttempts).toBe(2);
    expect(groupAttempts).toBe(2);
  });
});
