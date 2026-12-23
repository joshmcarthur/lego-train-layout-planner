import { expect, test, type Page } from '@playwright/test';

import { buildCurveLoop, createLayout } from '../../unit/connection-engine/layout-builder.ts';
import { placedPieces, setupInventory } from '../helpers/inventory.ts';

async function importLoop(page: Page): Promise<void> {
  const layout = createLayout(buildCurveLoop());
  await page.locator('input[type="file"]').setInputFiles({
    name: 'loop.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ schemaVersion: 1, catalogueVersion: layout.catalogueVersion, layout }),
    ),
  });
  await expect(placedPieces(page)).toHaveCount(16);
}

/** Furthest any rail sticks out of the canvas, in pixels; negative when all are inside. */
function worstOverflow(page: Page): Promise<number> {
  // Sample points along the rails. A rotated element's bounding box is the box
  // around its rotated box, whose empty corners can stick out past the track.
  return placedPieces(page)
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
}

test('an opened layout is fully in view until the view is moved', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  await importLoop(page);
  await expect.poll(() => worstOverflow(page)).toBeLessThan(0);

  await page.setViewportSize({ width: 1100, height: 600 });
  await expect.poll(() => worstOverflow(page)).toBeLessThan(0);

  const zoomIn = page.getByRole('button', { name: 'Zoom in' });
  for (let click = 0; click < 6; click++) {
    await zoomIn.click();
  }
  await expect.poll(() => worstOverflow(page)).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Fit to view' }).click();
  await expect.poll(() => worstOverflow(page)).toBeLessThan(0);
});

test('zooming in from the starting view makes track larger', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  const zoom = page.locator('editor-toolbar .zoom-label');
  await expect(zoom).toHaveText('600%');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoom).toHaveText('720%');
});
