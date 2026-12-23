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

  // Sample points along the rails. A rotated element's bounding box is the box
  // around its rotated box, whose empty corners can stick out past the track.
  const worstOverflow = () =>
    placedPieces(page)
      .locator('path.rail')
      .evaluateAll((rails) => {
        const view = (rails[0] as SVGPathElement).ownerSVGElement!.getBoundingClientRect();
        let worst = -Infinity;
        for (const rail of rails as SVGPathElement[]) {
          const toScreen = rail.getScreenCTM()!;
          const length = rail.getTotalLength();
          for (let step = 0; step <= 16; step++) {
            const { x, y } = rail.getPointAtLength((length * step) / 16).matrixTransform(toScreen);
            worst = Math.max(worst, view.left - x, x - view.right, view.top - y, y - view.bottom);
          }
        }
        return worst;
      });
  await expect.poll(worstOverflow).toBeLessThan(0);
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
