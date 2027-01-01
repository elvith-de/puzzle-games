import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { Puzzle } from '../../src/game/types';
import { findSolutions } from '../../tools/complete-solver';

export const FREE_TEST_TIME = '2026-06-15T10:00:00.000Z';

export async function preparePage(page: Page, time: string): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.clock.install({ time: new Date(time) });
  await page.clock.pauseAt(new Date(time));
}

export async function openFreeGame(
  page: Page,
  format = '6x6',
  difficulty = 'leicht',
  time = FREE_TEST_TIME,
): Promise<void> {
  await preparePage(page, time);
  await page.goto('/');
  const startButton = page.getByRole('button', { name: 'Rätsel starten', exact: true });
  await expect(startButton).toBeEnabled();

  if (format !== '6x6' || difficulty !== 'leicht') {
    await page.getByLabel('Feldformat', { exact: true }).selectOption(format);
    await page.getByLabel('Schwierigkeit', { exact: true }).selectOption(difficulty);
    await startButton.click();
  }

  const [rows, columns] = format.split('x').map(Number);
  await expect(page.locator('.grid-cell')).toHaveCount(rows * columns);
  await expect(startButton).toBeEnabled();
}

export function getCell(page: Page, index: number): Locator {
  return page.locator(`[data-cell-index="${index}"]`);
}

export async function readPuzzleGroup(page: Page, file: string): Promise<Puzzle[]> {
  const response = await page.request.get(`/catalog/${file}`);
  expect(response.ok()).toBe(true);
  const puzzles = (await response.json()) as Puzzle[];
  expect(puzzles).toHaveLength(10);
  return puzzles;
}

export function readRecord(page: Page, storeName: string, key: string): Promise<unknown> {
  return page.evaluate(
    ({ storeName: store, key: recordKey }) =>
      new Promise((resolve, reject) => {
        const openRequest = indexedDB.open('puzzle-games', 1);
        openRequest.onerror = () => reject(openRequest.error);
        openRequest.onsuccess = () => {
          const db = openRequest.result;
          const request = db.transaction(store, 'readonly').objectStore(store).get(recordKey);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => {
            const result = request.result;
            db.close();
            resolve(result);
          };
        };
      }),
    { storeName, key },
  );
}

export async function solvePuzzle(page: Page, puzzle: Puzzle): Promise<number> {
  const solutions = findSolutions(puzzle.initialCells, puzzle, 1);
  expect(solutions).toHaveLength(1);
  const solution = solutions[0];
  let moveCount = 0;

  for (let index = 0; index < solution.length; index += 1) {
    if (puzzle.initialCells[index] !== 'empty') {
      continue;
    }
    const target = solution[index];
    if (target === 'empty') {
      throw new Error(`Unerwarteter leerer Lösungswert an Index ${index}.`);
    }
    const clicks = target === 'caterpillar' ? 1 : 2;
    for (let click = 0; click < clicks; click += 1) {
      await getCell(page, index).click();
    }
    moveCount += 1;
  }

  return moveCount;
}
