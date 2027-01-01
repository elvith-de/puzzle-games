import { expect, test } from '@playwright/test';
import { getCell, openFreeGame, readRecord } from './helpers';

test.describe('Mobile Viewports', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Kompakte Bedienung, Theme und kleines Raster', async ({ page }) => {
    await openFreeGame(page);
    const themeButton = page.locator('.theme-toggle');
    await expect(themeButton).toBeVisible();
    const box = await themeButton.boundingBox();
    if (!box) {
      throw new Error('Theme-Button hat keine Layout-Box.');
    }
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(await themeButton.evaluate((element) => getComputedStyle(element).display)).toBe(
      'flex',
    );

    const cellBox = await getCell(page, 0).boundingBox();
    if (!cellBox) {
      throw new Error('Grid-Zelle hat keine Layout-Box.');
    }
    expect(cellBox.width).toBeGreaterThanOrEqual(36);
    expect(cellBox.height).toBeGreaterThanOrEqual(36);
    expect(Math.abs(cellBox.width - cellBox.height)).toBeLessThan(1);

    const help = page.locator('.game-help');
    await expect(help).toHaveJSProperty('open', false);
    await page.locator('.game-help summary').click();
    await expect(help).toHaveJSProperty('open', true);
    const dimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport);

    await themeButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(themeButton).toHaveAttribute(
      'aria-label',
      'Farbschema: Dunkel. Farbschema umschalten',
    );
    await expect.poll(() => readRecord(page, 'settings', 'theme')).toMatchObject({
      preference: 'dark',
    });
  });

  test('Großes Raster scrollt intern und bleibt tastaturbedienbar', async ({ page }) => {
    await openFreeGame(page, '14x14', 'leicht');
    const scroll = page.locator('.grid-scroll');
    await expect(scroll).toBeVisible();
    const dimensions = await scroll.evaluate((element) => ({
      client: element.clientWidth,
      content: element.scrollWidth,
    }));
    expect(dimensions.content).toBeGreaterThan(dimensions.client);

    await scroll.evaluate((element) => {
      element.scrollLeft = 120;
    });
    await expect.poll(() => scroll.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    await scroll.focus();
    await expect(scroll).toBeFocused();
    await getCell(page, 0).focus();
    await page.keyboard.press('ArrowRight');
    await expect(getCell(page, 1)).toBeFocused();

    const pageDimensions = await page.evaluate(() => ({
      viewport: window.innerWidth,
      content: document.documentElement.scrollWidth,
    }));
    expect(pageDimensions.content).toBeLessThanOrEqual(pageDimensions.viewport);
  });
});
