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

test('generated loops are drawn and open fully in view', async ({ page }) => {
  await setupInventory(page, {
    ...inventoryFixture,
    counts: { 'straight-16': 16, 'curve-r40': 24, 'switch-left': 1, 'switch-right': 1 },
  });
  await page.goto('generate/');
  await page.getByRole('button', { name: 'Generate' }).click();
  await expect(page.getByText('Closed loop', { exact: true })).toHaveCount(12, { timeout: 15_000 });

  // SVG created in the wrong namespace exists in the DOM but has no size.
  const rail = await page.locator('layout-thumbnail path.rail').first().boundingBox();
  expect(Math.max(rail?.width ?? 0, rail?.height ?? 0)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Open in editor' }).first().click();
  await page.waitForURL(/editor\/$/);
  await expect(page.getByText('Layout valid.')).toBeVisible();

  const canvas = (await page.getByTestId('editor-canvas').boundingBox())!;
  await expect(async () => {
    // Rails, not whole pieces: a rotated group's reported box is larger than it is.
    for (const track of await placedPieces(page).locator('path.rail').all()) {
      const box = (await track.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(canvas.x - 1);
      expect(box.y).toBeGreaterThanOrEqual(canvas.y - 1);
      expect(box.x + box.width).toBeLessThanOrEqual(canvas.x + canvas.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(canvas.y + canvas.height + 1);
    }
  }).toPass({ timeout: 5000 });
});
