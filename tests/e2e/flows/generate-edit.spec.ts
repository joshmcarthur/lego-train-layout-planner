import { expect, test } from '@playwright/test';

import { inventoryFixture, placedPieces, setupInventory } from '../helpers/inventory.ts';

test('random inventory generate opens layout in editor', async ({ page }) => {
  await setupInventory(page);
  await page.goto('generate/');
  await page.waitForSelector('layout-generator-panel');

  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByText(/Explored \d+ configurations/)).toBeVisible({ timeout: 30_000 });

  const openInEditor = page.getByRole('button', { name: 'Open in editor' }).first();
  await expect(openInEditor).toBeVisible({ timeout: 30_000 });
  await openInEditor.click();

  await page.waitForURL(/editor\/$/);
  await page.waitForSelector('[data-testid="editor-canvas"]');
  await expect(placedPieces(page)).not.toHaveCount(0);
});

test('thumbnails draw the track', async ({ page }) => {
  await setupInventory(page);
  await page.goto('generate/');
  await page.getByRole('button', { name: 'Generate' }).click();

  // SVG created in the wrong namespace exists in the DOM but has no size.
  const rail = page.locator('layout-thumbnail path.rail').first();
  await expect(rail).toBeAttached({ timeout: 30_000 });
  const box = await rail.boundingBox();
  expect(Math.max(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThan(0);
});

test('enough curves give a full page of closed loops', async ({ page }) => {
  await setupInventory(page, {
    ...inventoryFixture,
    counts: { 'straight-16': 16, 'curve-r40': 24, 'switch-left': 1, 'switch-right': 1 },
  });
  await page.goto('generate/');
  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByText('Closed loop', { exact: true })).toHaveCount(12, { timeout: 15_000 });

  await page.getByRole('button', { name: 'Open in editor' }).first().click();
  await page.waitForURL(/editor\/$/);
  await expect(page.getByText('Layout valid.')).toBeVisible();
});

test('too few curves for a loop is explained', async ({ page }) => {
  await setupInventory(page);
  await page.goto('generate/');
  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByText(/A closed loop needs at least 16 curves and you have 2/)).toBeVisible();
});

test('a crossing gives figures of eight that open in the editor', async ({ page }) => {
  await setupInventory(page, {
    ...inventoryFixture,
    counts: { ...inventoryFixture.counts, 'straight-16': 12, 'curve-r40': 24, 'crossing-16': 1 },
  });
  await page.goto('generate/');
  await page.getByRole('button', { name: /generate/i }).click();

  const card = page.getByRole('listitem').filter({ hasText: 'Figure of eight' }).first();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Open in editor' }).click();
  await page.waitForURL(/editor\/$/);
  await expect(placedPieces(page).locator('path[d="M 0 0 L 16 0 M 8 -8 L 8 8"]').first()).toBeVisible();
  await expect(page.getByText('Layout valid')).toBeVisible();
});
