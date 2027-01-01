import { expect, test } from '@playwright/test';
import {
  getCell,
  openFreeGame,
  readPuzzleGroup,
  readRecord,
  solvePuzzle,
} from './helpers';

test('Eingabe, Vorgaben, Tastatur und Live-Region', async ({ page }) => {
  await openFreeGame(page);
  const moveCount = page.locator('#game-move-count');
  const given = getCell(page, 0);

  await given.focus();
  await page.keyboard.press('Enter');
  await expect(given).toHaveAttribute('data-value', 'caterpillar');
  await expect(given).toHaveAttribute('aria-disabled', 'true');
  await expect(moveCount).toHaveText('Züge: 0');

  const own = getCell(page, 13);
  await own.click();
  await expect(own).toHaveAttribute('data-value', 'caterpillar');
  await expect(own).toBeFocused();
  await expect(page.locator('#game-status')).toHaveText(
    'Zeile 3, Spalte 2: Raupe. Konflikte werden in zwei Sekunden geprüft.',
  );

  await page.keyboard.press('ArrowUp');
  await expect(getCell(page, 7)).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(own).toBeFocused();
  await page.keyboard.press('Home');
  await expect(getCell(page, 12)).toBeFocused();
  await page.keyboard.press('End');
  await expect(getCell(page, 17)).toBeFocused();
  await page.keyboard.press('Control+Home');
  await expect(getCell(page, 0)).toBeFocused();
  await page.keyboard.press('Control+End');
  await expect(getCell(page, 35)).toBeFocused();
  await expect(page.locator('.grid-cell[tabindex="0"]')).toHaveCount(1);

  await own.focus();
  await page.keyboard.press('Enter');
  await expect(own).toHaveAttribute('data-value', 'butterfly');
  await expect(moveCount).toHaveText('Züge: 1');
});

test('Konflikt-Debounce bei 2000 ms und Neubeginn nach eigener Eingabe', async ({ page }) => {
  await openFreeGame(page);
  await getCell(page, 13).click();
  await getCell(page, 15).click();

  await page.clock.runFor(1999);
  await expect(page.locator('[data-conflict="true"]')).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(getCell(page, 13)).toHaveAttribute('data-conflict', 'true');
  await expect(getCell(page, 14)).toHaveAttribute('data-conflict', 'true');
  await expect(getCell(page, 15)).toHaveAttribute('data-conflict', 'true');
  await expect(page.locator('#game-status')).toContainText('Adjazenzkonflikt');

  await getCell(page, 16).click();
  await expect(page.locator('[data-conflict="true"]')).toHaveCount(0);
  await page.clock.runFor(1999);
  await expect(page.locator('[data-conflict="true"]')).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(page.locator('[data-conflict="true"]')).not.toHaveCount(0);
});

test('Undo-Gruppierung, Hinweise und bestätigtes Reset', async ({ page }) => {
  await openFreeGame(page);
  const own = getCell(page, 13);
  const moveCount = page.locator('#game-move-count');
  const hintCount = page.locator('#game-hint-count');
  const undoButton = page.getByRole('button', { name: 'Zug zurücknehmen', exact: true });
  const resetButton = page.getByRole('button', { name: 'Zurücksetzen', exact: true });

  await own.click();
  await own.click();
  await expect(own).toHaveAttribute('data-value', 'butterfly');
  await expect(moveCount).toHaveText('Züge: 1');
  await page.clock.runFor(600);
  await own.click();
  await expect(own).toHaveAttribute('data-value', 'empty');
  await expect(moveCount).toHaveText('Züge: 2');

  const valuesBeforeHint = await page
    .locator('.grid-cell')
    .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-value')));
  await page.getByRole('button', { name: 'Hinweis', exact: true }).click();
  await expect(hintCount).toHaveText('Hinweise: 1');
  await expect(page.locator('#game-status')).toContainText('Hinweis 1:');
  const valuesAfterHint = await page
    .locator('.grid-cell')
    .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-value')));
  expect(valuesAfterHint).toEqual(valuesBeforeHint);

  await undoButton.click();
  await expect(own).toHaveAttribute('data-value', 'butterfly');
  await expect(moveCount).toHaveText('Züge: 1');
  await expect(hintCount).toHaveText('Hinweise: 1');

  await page.clock.runFor(5000);
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:05');
  await resetButton.click();
  const confirmation = page.locator('#reset-confirmation');
  const cancelButton = page.getByRole('button', { name: 'Abbrechen', exact: true });
  await expect(confirmation).toBeVisible();
  await expect(cancelButton).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(confirmation).toBeHidden();
  await expect(resetButton).toBeFocused();
  await expect(moveCount).toHaveText('Züge: 1');

  await resetButton.click();
  await page.getByRole('button', { name: 'Wirklich zurücksetzen', exact: true }).click();
  await expect(confirmation).toBeHidden();
  await expect(own).toHaveAttribute('data-value', 'empty');
  await expect(moveCount).toHaveText('Züge: 0');
  await expect(hintCount).toHaveText('Hinweise: 0');
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:00');
  await expect(undoButton).toBeDisabled();
});

test('Free-Game-Fortschritt übersteht das Neuladen', async ({ page }) => {
  await openFreeGame(page);
  await getCell(page, 13).click();
  await page.getByRole('button', { name: 'Hinweis', exact: true }).click();
  await page.clock.runFor(5000);
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:05');
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => readRecord(page, 'progress', 'free')).toMatchObject({
    moveCount: 1,
    hintCount: 1,
    elapsedMilliseconds: 5000,
  });

  await page.reload();
  await expect(page.locator('.grid-cell')).toHaveCount(36);
  await expect(page.locator('#game-status')).toHaveText(
    'Gespeicherter Spielstand wiederhergestellt.',
  );
  await expect(getCell(page, 13)).toHaveAttribute('data-value', 'caterpillar');
  await expect(page.locator('#game-move-count')).toHaveText('Züge: 1');
  await expect(page.locator('#game-hint-count')).toHaveText('Hinweise: 1');
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:05');
});

test('Vollständiges Rätsel: Abschluss und Timer-Stopp', async ({ page }) => {
  const puzzles = await readPuzzleGroup(page, 'r06-c06-leicht.json');
  const puzzle = puzzles[0];
  await openFreeGame(page);
  await expect.poll(() => readRecord(page, 'settings', 'free')).toMatchObject({
    puzzleId: puzzle.id,
  });

  const expectedMoves = await solvePuzzle(page, puzzle);
  await expect(page.locator('.grid-region')).toHaveAttribute('data-complete', 'true');
  await expect(page.locator('#game-status')).toContainText('Gelöst!');
  await expect(page.locator('#game-move-count')).toHaveText(`Züge: ${expectedMoves}`);
  await expect(page.locator('.celebration')).toBeVisible();
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:00');

  await page.clock.runFor(5000);
  await expect(page.locator('#game-timer')).toHaveText('Zeit: 00:00');
  await expect(page.locator('#game-status')).toContainText('Gelöst!');
});
