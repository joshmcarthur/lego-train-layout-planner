import { expect, test, type Page } from '@playwright/test';

import type { Heading } from '../../../src/packages/piece-catalogue/types.ts';
import { buildCurveLoop, placePiece } from '../../unit/connection-engine/layout-builder.ts';
import { importPlacements } from '../helpers/import-layout.ts';
import { setupInventory } from '../helpers/inventory.ts';

/** Page sizes of the PDF the browser would print, in points. */
async function printedPages(page: Page): Promise<Array<{ width: number; height: number }>> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  return [...pdf.matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/g)].map((match) => ({
    width: Number(match[1]),
    height: Number(match[2]),
  }));
}

function line(heading: Heading) {
  const [dx, dy] = heading === 0 ? [16, 0] : [0, 16];
  return [0, 1, 2, 3].map((i) => placePiece('straight-16', i * dx, i * dy, heading));
}

test('printing shows only the layout, its size and its parts', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');
  await importPlacements(page, buildCurveLoop());
  const sheet = page.locator('print-sheet');
  await expect(sheet).toBeHidden();

  await page.emulateMedia({ media: 'print' });
  await expect(sheet.getByText('16 × Curved Track R40 22.5°')).toBeVisible();
  await expect(sheet.getByText(/Needs about \d+ × \d+ cm/)).toBeVisible();
  await expect(sheet.locator('g.piece')).toHaveCount(16);
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.locator('editor-canvas')).toBeHidden();
});

test('a layout prints on one page, turned to suit its shape', async ({ page }) => {
  await setupInventory(page);
  await page.goto('editor/');

  await importPlacements(page, line(0));
  const wide = await printedPages(page);
  expect(wide).toHaveLength(1);
  expect(wide[0]!.width).toBeGreaterThan(wide[0]!.height);

  await importPlacements(page, line(4));
  const tall = await printedPages(page);
  expect(tall).toHaveLength(1);
  expect(tall[0]!.height).toBeGreaterThan(tall[0]!.width);
});

test('Print is in the More menu', async ({ page }) => {
  await setupInventory(page);
  await page.addInitScript(() => {
    window.print = () => document.body.setAttribute('data-printed', '');
  });
  await page.goto('editor/');
  await page.getByText('More', { exact: true }).click();
  await page.getByRole('button', { name: 'Print' }).click();
  await expect(page.locator('body[data-printed]')).toBeAttached();
});
