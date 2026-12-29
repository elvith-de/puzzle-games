import { afterEach, describe, expect, it, vi } from 'vitest';
import { getGroupStem, getPuzzleId } from '../../src/game/catalog';
import { createCatalogLoader } from '../../src/game/catalog-loader';
import type { CatalogLoader } from '../../src/game/catalog-loader';
import {
  getDailySelection,
  getDailySelectionForDate,
  getMillisecondsUntilNextBerlinDay,
} from '../../src/game/daily';
import { createGameProgressSnapshot } from '../../src/game/progress';
import { createGameState, playCell } from '../../src/game/state';
import type { CellValue, Difficulty, GridFormat, Puzzle } from '../../src/game/types';
import { createDailyGameController } from '../../src/ui/daily-game';
import type { DailyGameController } from '../../src/ui/daily-game';
import type { GameControllerOptions } from '../../src/ui/game-controller';
import { FakeElement } from './dom-helpers';
import { MemoryProgressStore } from './memory-progress-store';

interface FakeTask {
  handler: () => void;
  delay: number;
  cancelled: boolean;
}

interface SetupOptions {
  instant?: string;
  completedDates?: Set<string>;
  loadGroup?: CatalogLoader['loadGroup'];
  store?: MemoryProgressStore;
}

const activeControllers: DailyGameController[] = [];
const catalogFiles = import.meta.glob('../../public/catalog/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

function createRealCatalogLoader(): CatalogLoader {
  return createCatalogLoader({
    baseUrl: '/catalog',
    fetch: async (input) => {
      const path = input.slice('/catalog/'.length);
      const content = catalogFiles[`../../public/catalog/${path}`];
      if (content === undefined) {
        throw new Error(`Testdatei fehlt: ${path}`);
      }
      return {
        ok: true,
        status: 200,
        json: async () => JSON.parse(content),
      };
    },
  });
}

function createGroup(format: GridFormat, difficulty: Difficulty): Puzzle[] {
  const stem = getGroupStem(format, difficulty);
  return Array.from({ length: 10 }, (_, index) => ({
    id: getPuzzleId(stem, index),
    ...format,
    difficulty,
    initialCells: Array<CellValue>(format.rows * format.columns).fill('empty'),
  }));
}

function setup(options: SetupOptions = {}): {
  controller: DailyGameController;
  created: GameControllerOptions[];
  tasks: FakeTask[];
  loader: { loadGroup: ReturnType<typeof vi.fn> };
  dateElement: FakeElement;
  formatElement: FakeElement;
  completionElement: FakeElement;
  status: FakeElement;
  completedDates: Set<string>;
  setNow: (instant: string) => void;
} {
  const instant = options.instant ?? '2026-01-01T12:00:00Z';
  let current = new Date(instant);
  const completedDates = options.completedDates ?? new Set<string>();
  const created: GameControllerOptions[] = [];
  const tasks: FakeTask[] = [];
  const container = new FakeElement('section');
  const status = new FakeElement('p');
  const dateElement = new FakeElement('p');
  const formatElement = new FakeElement('p');
  const completionElement = new FakeElement('p');
  const loader = {
    loadGroup: vi.fn(
      options.loadGroup ??
        (async (format: GridFormat, difficulty: Difficulty) => createGroup(format, difficulty)),
    ),
  };
  const controller = createDailyGameController({
    container: container as unknown as HTMLElement,
    status: status as unknown as HTMLElement,
    dateElement: dateElement as unknown as HTMLElement,
    formatElement: formatElement as unknown as HTMLElement,
    completionElement: completionElement as unknown as HTMLElement,
    loader,
    store: options.store,
    completedDates,
    now: () => new Date(current),
    setTimeout: (handler, delay) => {
      const task: FakeTask = { handler, delay, cancelled: false };
      tasks.push(task);
      return task;
    },
    clearTimeout: (handle) => {
      (handle as FakeTask).cancelled = true;
    },
    createController: (controllerOptions) => {
      created.push(controllerOptions);
      return {
        getState: () => createGameState(controllerOptions.puzzle),
        getElapsedMilliseconds: () => 0,
        destroy: vi.fn(),
      };
    },
  });
  activeControllers.push(controller);

  return {
    controller,
    created,
    tasks,
    loader,
    dateElement,
    formatElement,
    completionElement,
    status,
    completedDates,
    setNow: (value) => {
      current = new Date(value);
    },
  };
}

afterEach(() => {
  for (const controller of activeControllers.splice(0)) {
    controller.destroy();
  }
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('Daily-Game-Controller', () => {
  it('lädt die exakte Daily-ID und zeigt Berliner Datum und Format', async () => {
    const instant = '2026-01-01T12:00:00Z';
    const { controller, created, tasks, loader, dateElement, formatElement, completionElement } =
      setup({ instant });

    await controller.start();

    const selection = getDailySelection(new Date(instant));
    expect(loader.loadGroup).toHaveBeenCalledWith(selection.format, selection.difficulty);
    expect(created).toHaveLength(1);
    expect(created[0].puzzle.id).toBe(selection.puzzleId);
    expect(dateElement.textContent).toBe('Tagesrätsel vom 01.01.2026 (Europe/Berlin)');
    expect(formatElement.textContent).toBe('6×6 · Leicht');
    expect(completionElement.textContent).toBe('Noch nicht gelöst');
    expect(tasks).toHaveLength(1);
    expect(tasks[0].delay).toBe(getMillisecondsUntilNextBerlinDay(new Date(instant)));
  });

  it('lädt in verschiedenen lokalen Zeitzonen dieselbe Puzzle-ID', async () => {
    const puzzleIds: string[] = [];
    for (const timeZone of ['UTC', 'America/New_York', 'Pacific/Auckland']) {
      vi.stubEnv('TZ', timeZone);
      const context = setup({ instant: '2026-06-15T22:30:00Z' });
      await context.controller.start();
      puzzleIds.push(context.created[0].puzzle.id);
      context.controller.destroy();
    }

    expect(new Set(puzzleIds).size).toBe(1);
    expect(puzzleIds[0]).toBe(getDailySelectionForDate('2026-06-16').puzzleId);
  });

  it('lädt nach Berliner Mitternacht automatisch das neue Tagesrätsel', async () => {
    const context = setup({ instant: '2026-01-15T22:59:59Z' });
    await context.controller.start();
    const firstId = context.created[0].puzzle.id;
    expect(context.tasks[0].delay).toBe(1000);

    context.setNow('2026-01-15T23:00:00Z');
    context.tasks[0].handler();
    await vi.waitFor(() => expect(context.created).toHaveLength(2));

    const nextSelection = getDailySelection(new Date('2026-01-15T23:00:00Z'));
    expect(context.created[1].puzzle.id).toBe(nextSelection.puzzleId);
    expect(context.created[1].puzzle.id).not.toBe(firstId);
    expect(context.dateElement.textContent).toBe(
      'Tagesrätsel vom 16.01.2026 (Europe/Berlin)',
    );
    expect(context.tasks).toHaveLength(2);
  });

  it('hält abgeschlossene Daten über Controller-Wechsel sichtbar', async () => {
    const completedDates = new Set<string>();
    const first = setup({ completedDates });
    await first.controller.start();
    const date = getDailySelection(new Date('2026-01-01T12:00:00Z')).date;

    first.created[0].onComplete?.();
    expect(completedDates.has(date)).toBe(true);
    expect(first.completionElement.textContent).toBe('Heute bereits gelöst ✓');
    expect(first.completionElement.dataset.completed).toBe('true');
    first.controller.destroy();

    const second = setup({ completedDates });
    await second.controller.start();
    expect(second.completionElement.textContent).toBe('Heute bereits gelöst ✓');
    second.controller.destroy();

    const nextDay = setup({
      instant: '2026-01-02T12:00:00Z',
      completedDates,
    });
    await nextDay.controller.start();
    expect(nextDay.completionElement.textContent).toBe('Noch nicht gelöst');
    expect(nextDay.completionElement.dataset.completed).toBeUndefined();
  });

  it('verwirft eine nach Destroy abgeschlossene Ladung', async () => {
    let resolveLoad!: (puzzles: readonly Puzzle[]) => void;
    const pending = new Promise<readonly Puzzle[]>((resolve) => {
      resolveLoad = resolve;
    });
    const context = setup({ loadGroup: () => pending });

    const starting = context.controller.start();
    context.controller.destroy();
    resolveLoad(createGroup({ rows: 6, columns: 6 }, 'leicht'));
    await starting;

    expect(context.created).toHaveLength(0);
    expect(context.status.textContent).toBe('');
  });

  it('lädt alle 365 Daily-IDs aus 2026 über den echten Katalog', async () => {
    const realLoader = createRealCatalogLoader();
    const context = setup({ loadGroup: realLoader.loadGroup });

    for (let day = 0; day < 365; day += 1) {
      const instant = new Date(Date.UTC(2026, 0, 1 + day, 12));
      context.setNow(instant.toISOString());
      await context.controller.start();
      const selection = getDailySelection(instant);
      expect(context.created.at(-1)?.puzzle.id).toBe(selection.puzzleId);
      expect(context.created.at(-1)?.puzzle.initialCells).toHaveLength(
        selection.format.rows * selection.format.columns,
      );
    }

    expect(context.created).toHaveLength(365);
  });

  it('hält den Daily-Abschluss nach Undo und Reload über completedAt sichtbar', async () => {
    const instant = '2026-01-01T12:00:00Z';
    const selection = getDailySelection(new Date(instant));
    const key = `daily:${selection.date}`;
    const puzzle = createGroup(selection.format, selection.difficulty).find(
      (candidate) => candidate.id === selection.puzzleId,
    )!;
    const timestamp = Date.parse(instant) - 60 * 60 * 1000;
    const completedAt = new Date(timestamp - 2000).toISOString();
    const state = playCell(createGameState(puzzle), 0);
    const snapshot = createGameProgressSnapshot(
      state,
      5000,
      { index: 0, timestamp: timestamp - 1000 },
      timestamp,
      completedAt,
    );
    const store = new MemoryProgressStore();
    await store.saveProgress(key, snapshot);
    const first = setup({ instant, store });

    await first.controller.start();

    expect(first.created[0].initialProgress).toMatchObject({
      puzzleId: selection.puzzleId,
      elapsedMilliseconds: 5000,
      completedAt,
    });
    expect(first.completionElement.textContent).toBe('Heute bereits gelöst ✓');

    const openSnapshot = createGameProgressSnapshot(
      createGameState(puzzle),
      6000,
      undefined,
      timestamp + 1000,
    );
    first.created[0].onProgress?.(openSnapshot);
    expect(await store.getProgress(key, puzzle)).toMatchObject({
      completed: false,
      completedAt,
      elapsedMilliseconds: 6000,
    });
    first.controller.destroy();

    const second = setup({ instant, store });
    await second.controller.start();
    expect(second.created[0].initialProgress).toMatchObject({
      completed: false,
      completedAt,
    });
    expect(second.completionElement.textContent).toBe('Heute bereits gelöst ✓');
  });

  it('meldet korrupte Daily-Fortschritte als Speicherfehler', async () => {
    const instant = '2026-01-01T12:00:00Z';
    const selection = getDailySelection(new Date(instant));
    const key = `daily:${selection.date}`;
    const puzzle = createGroup(selection.format, selection.difficulty).find(
      (candidate) => candidate.id === selection.puzzleId,
    )!;
    const snapshot = createGameProgressSnapshot(
      createGameState(puzzle),
      0,
      undefined,
      Date.parse(instant),
    );
    const store = new MemoryProgressStore();
    store.progress.set(key, { ...snapshot, key, completed: true });
    const context = setup({ instant, store });

    await context.controller.start();

    expect(context.created).toHaveLength(0);
    expect(context.status.dataset.kind).toBe('error');
    expect(context.status.textContent).toContain('Speicherfehler:');
    expect(context.status.textContent).toContain('Abschlussstatus');
  });

  it('meldet eine fehlende Daily-ID verständlich', async () => {
    const context = setup({ loadGroup: async () => [] });
    const selection = getDailySelection(new Date('2026-01-01T12:00:00Z'));

    await context.controller.start();

    expect(context.created).toHaveLength(0);
    expect(context.status.dataset.kind).toBe('empty');
    expect(context.status.textContent).toBe(
      `Tagesrätsel ${selection.puzzleId} wurde im Katalog nicht gefunden.`,
    );
  });
});
