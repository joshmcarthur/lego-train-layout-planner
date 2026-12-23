import { expect, test } from '@playwright/test';

import { setupInventory } from './helpers/inventory.ts';

test('app shell shows navigation on editor', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  await page.waitForSelector('[data-testid="editor-canvas"]');

  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Generate' })).toBeVisible();
});

test('top bar holds the editor actions', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  await page.waitForSelector('[data-testid="editor-canvas"]');
  const nav = page.getByRole('navigation', { name: 'Main' });

  await nav.getByRole('button', { name: 'Save', exact: true }).click();
  const name = page.getByLabel('Name');
  await name.fill('');
  // Editor shortcuts (R, Space) must not swallow typing.
  await name.pressSequentially('our loop');
  await expect(name).toHaveValue('our loop');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Layout saved')).toBeVisible();

  await nav.getByRole('button', { name: 'Library' }).click();
  await expect(page.getByText('our loop')).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await nav.getByText('More', { exact: true }).click();
  const download = page.waitForEvent('download');
  await nav.getByRole('button', { name: 'Export JSON' }).click();
  await download;
  await expect(nav.getByRole('button', { name: 'Export JSON' })).toBeHidden();
});

test('palette and canvas fill the window', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  await page.waitForSelector('[data-testid="editor-canvas"]');

  for (const size of [{ width: 1280, height: 800 }, { width: 1600, height: 1100 }]) {
    await page.setViewportSize(size);
    const palette = (await page.locator('inventory-palette').boundingBox())!;
    const canvas = (await page.locator('editor-canvas').boundingBox())!;
    expect(palette.height).toBeCloseTo(canvas.height, 0);
    // Only the hint line and page padding remain below.
    expect(size.height - (canvas.y + canvas.height)).toBeLessThan(80);
    expect(size.width - (canvas.x + canvas.width)).toBeLessThan(32);
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    );
    expect(scrolls).toBe(false);
  }
});

test('mobile editor shows view-only banner and hides palette', async ({ page }) => {
  await setupInventory(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('editor/');
  await page.waitForSelector('[data-testid="editor-canvas"]');

  await expect(page.getByTestId('mobile-editor-banner')).toBeVisible();
  await expect(page.getByTestId('palette-straight-16')).toHaveCount(0);
});
