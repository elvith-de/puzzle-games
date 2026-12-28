import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogEmptyError, CatalogLoadError } from '../../src/game/catalog-errors';
import type { CatalogLoader } from '../../src/game/catalog-loader';
import type { CellValue, Difficulty, GridFormat, Puzzle } from '../../src/game/types';
import { createFreeGameController } from '../../src/ui/free-game';
import type { FreeGameController, GameControllerFactory } from '../../src/ui/free-game';
import { createGameController } from '../../src/ui/game-controller';
import { FakeElement } from './dom-helpers';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function createPuzzles(
  format: GridFormat = { rows: 6, columns: 6 },
  difficulty: Difficulty = 'leicht',
): Puzzle[] {
  return ['a', 'b', 'c'].map((suffix) => ({
    id: `puzzle-${suffix}`,
    ...format,
    difficulty,
    initialCells: Array<CellValue>(format.rows * format.columns).fill('empty'),
  }));
}

function setup(
  loadGroup: CatalogLoader['loadGroup'],
  random: () => number = () => 0,
): {
  controller: FreeGameController;
  formatSelect: FakeElement;
  difficultySelect: FakeElement;
  startButton: FakeElement;
  container: FakeElement;
  status: FakeElement;
  loader: { loadGroup: CatalogLoader['loadGroup'] };
  createdPuzzles: Puzzle[];
} {
  const formatSelect = new FakeElement('select');
  formatSelect.value = '6x6';
  const difficultySelect = new FakeElement('select');
  const startButton = new FakeElement('button');
  const container = new FakeElement('section');
  const status = new FakeElement('p');
  const createdPuzzles: Puzzle[] = [];
  const loader = { loadGroup: vi.fn(loadGroup) };
  const createController: GameControllerFactory = (options) => {
    createdPuzzles.push(options.puzzle);
    return createGameController(options);
  };
  const controller = createFreeGameController({
    formatSelect: formatSelect as unknown as HTMLSelectElement,
    difficultySelect: difficultySelect as unknown as HTMLSelectElement,
    startButton: startButton as unknown as HTMLButtonElement,
    container: container as unknown as HTMLElement,
    status: status as unknown as HTMLElement,
    loader,
    random,
    createController,
  });
  difficultySelect.value = 'leicht';

  return {
    controller,
    formatSelect,
    difficultySelect,
    startButton,
    container,
    status,
    loader,
    createdPuzzles,
  };
}

describe('Freies Spiel', () => {
  beforeEach(() => {
    vi.stubGlobal('document', {
      createElement: (tagName: string) => new FakeElement(tagName),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('zeigt Ladezustand und startet nach dem Laden ein passendes Rätsel', async () => {
    const pending = createDeferred<readonly Puzzle[]>();
    const { controller, startButton, container, status, createdPuzzles } = setup(
      () => pending.promise,
    );

    const starting = controller.start();
    expect(startButton.disabled).toBe(true);
    expect(status.dataset.kind).toBe('loading');
    expect(status.textContent).toBe('Rätsel wird geladen …');
    expect(status.getAttribute('role')).toBe('status');
    expect(status.getAttribute('aria-live')).toBe('polite');

    pending.resolve(createPuzzles());
    await starting;

    expect(startButton.disabled).toBe(false);
    expect(createdPuzzles.map((puzzle) => puzzle.id)).toEqual(['puzzle-a']);
    expect(container.children.length).toBeGreaterThan(0);
    expect(status.dataset.kind).toBe('default');
  });

  it('startet über den Button und vermeidet direkte Wiederholungen', async () => {
    const { controller, startButton, status, createdPuzzles } = setup(
      async () => createPuzzles(),
      () => 0,
    );

    startButton.dispatch('click');
    await vi.waitFor(() => expect(createdPuzzles).toHaveLength(1));
    const secondStart = controller.start();
    expect(status.textContent).toBe('Rätsel wird geladen …');
    await secondStart;
    await controller.start();
    await controller.start();

    expect(createdPuzzles.map((puzzle) => puzzle.id)).toEqual([
      'puzzle-a',
      'puzzle-b',
      'puzzle-a',
      'puzzle-b',
    ]);
  });

  it('übernimmt Format und Schwierigkeit erst nach einem erneuten Start', async () => {
    const { controller, formatSelect, difficultySelect, container, status, loader, createdPuzzles } =
      setup(async (format, difficulty) => createPuzzles(format, difficulty));
    await controller.start();

    formatSelect.value = '6x8';
    formatSelect.dispatch('change');
    expect(container.children).toHaveLength(0);
    expect(status.textContent).toBe('Auswahl geändert. Bitte „Rätsel starten“ wählen.');
    expect(createdPuzzles).toHaveLength(1);

    difficultySelect.value = 'schwer';
    difficultySelect.dispatch('change');
    await controller.start();

    expect(loader.loadGroup).toHaveBeenLastCalledWith({ rows: 6, columns: 8 }, 'schwer');
    expect(createdPuzzles[1]).toMatchObject({
      rows: 6,
      columns: 8,
      difficulty: 'schwer',
    });
  });

  it('verwirft eine veraltete Ladung nach einer Auswahländerung', async () => {
    const pending = createDeferred<readonly Puzzle[]>();
    const { controller, formatSelect, difficultySelect, status, createdPuzzles } = setup(
      () => pending.promise,
    );

    const starting = controller.start();
    formatSelect.value = '6x8';
    difficultySelect.value = 'mittel';
    formatSelect.dispatch('change');
    pending.resolve(createPuzzles());
    await starting;

    expect(createdPuzzles).toHaveLength(0);
    expect(status.textContent).toBe('Auswahl geändert. Bitte „Rätsel starten“ wählen.');
    expect(status.dataset.kind).toBe('default');
  });

  it('zeigt leere Kataloggruppen ohne zusätzliches Fehlerpräfix', async () => {
    const { controller, container, status, startButton } = setup(async () => {
      throw new CatalogEmptyError('Keine Rätsel für 6×6, leicht gefunden.');
    });

    await controller.start();

    expect(container.children).toHaveLength(0);
    expect(status.dataset.kind).toBe('empty');
    expect(status.textContent).toBe('Keine Rätsel für 6×6, leicht gefunden.');
    expect(startButton.disabled).toBe(false);
  });

  it('zeigt katalogbezogene Fehler verständlich an', async () => {
    const { controller, status } = setup(async () => {
      throw new CatalogLoadError('Katalogdatei index.json enthält ungültiges JSON.');
    });

    await controller.start();

    expect(status.dataset.kind).toBe('error');
    expect(status.textContent).toBe(
      'Katalogfehler: Katalogdatei index.json enthält ungültiges JSON.',
    );
  });

  it('ignoriert nach Destroy späte Ladungen und entfernt alle Listener', async () => {
    const pending = createDeferred<readonly Puzzle[]>();
    const { controller, formatSelect, startButton, container, status, loader, createdPuzzles } =
      setup(() => pending.promise);

    const starting = controller.start();
    controller.destroy();
    expect(container.children).toHaveLength(0);
    expect(status.textContent).toBe('');
    expect(status.dataset.kind).toBeUndefined();
    expect(startButton.disabled).toBe(true);

    pending.resolve(createPuzzles());
    await starting;
    await controller.start();
    startButton.dispatch('click');
    formatSelect.dispatch('change');

    expect(createdPuzzles).toHaveLength(0);
    expect(loader.loadGroup).toHaveBeenCalledTimes(1);
    expect(status.textContent).toBe('');
  });
});
