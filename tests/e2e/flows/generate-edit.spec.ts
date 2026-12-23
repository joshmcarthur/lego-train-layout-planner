import { expect, test } from '@playwright/test';

import { placedPieces, setupInventory } from '../helpers/inventory.ts';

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
