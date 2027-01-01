import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { getDailySelectionForDate } from '../../src/game/daily';
import {
  preparePage,
  readPuzzleGroup,
  readRecord,
  solvePuzzle,
} from './helpers';

async function openDaily(page: Page, time: string): Promise<void> {
  await preparePage(page, time);
  await page.goto('/');
  await page.getByLabel('Spielmodus', { exact: true }).selectOption('daily');
  await expect(page.locator('.daily-panel')).toBeVisible();
}

test('Daily-Auswahl und Wechsel um Berliner Mitternacht', async ({ page }) => {
  await openDaily(page, '2026-01-01T22:59:59.000Z');
  await expect(page.locator('.daily-date')).toHaveText(
    'Tagesrätsel vom 01.01.2026 (Europe/Berlin)',
  );
  await expect(page.locator('.daily-format')).toHaveText('6×6 · Leicht');
  await expect(page.locator('.grid-cell')).toHaveCount(36);
  await expect(page.locator('#format-select')).toBeHidden();
  await expect(page.locator('#difficulty-select')).toBeHidden();

  const next = getDailySelectionForDate('2026-01-02');
  expect(next.format).toEqual({ rows: 6, columns: 8 });
  expect(next.difficulty).toBe('mittel');
  await page.clock.runFor(1000);
  await expect(page.locator('.daily-date')).toHaveText(
    'Tagesrätsel vom 02.01.2026 (Europe/Berlin)',
  );
  await expect(page.locator('.daily-format')).toHaveText('6×8 · Mittel');
  await expect(page.locator('.grid-cell')).toHaveCount(48);
});

test('Daily-Abschluss und completedAt nach dem Neuladen', async ({ page }) => {
  const time = '2026-01-01T10:00:00.000Z';
  const selection = getDailySelectionForDate('2026-01-01');
  await openDaily(page, time);
  await expect(page.locator('.grid-cell')).toHaveCount(36);
  const puzzles = await readPuzzleGroup(page, selection.groupFile);
  const puzzle = puzzles.find((candidate) => candidate.id === selection.puzzleId);
  if (!puzzle) {
    throw new Error(`Daily-Rätsel ${selection.puzzleId} fehlt im Katalog.`);
  }

  await solvePuzzle(page, puzzle);
  await expect(page.locator('.daily-completion')).toHaveText('Heute bereits gelöst ✓');
  await expect(page.locator('#game-status')).toContainText('Gelöst!');
  await expect
    .poll(() => readRecord(page, 'progress', `daily:${selection.date}`))
    .toMatchObject({ completed: true, completedAt: time });

  await page.reload();
  await page.getByLabel('Spielmodus', { exact: true }).selectOption('daily');
  await expect(page.locator('.daily-panel')).toBeVisible();
  await expect(page.locator('.grid-cell')).toHaveCount(36);
  await expect(page.locator('.daily-completion')).toHaveText('Heute bereits gelöst ✓');
  await expect(page.locator('#game-status')).toContainText('Gelöst!');
});
