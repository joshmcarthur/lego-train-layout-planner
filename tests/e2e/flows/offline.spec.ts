import { expect, test } from '@playwright/test';

import { inventoryFixture, placedPieces, setupInventory } from '../helpers/inventory.ts';

test('every page works offline after one visit', async ({ page, context }) => {
  await setupInventory(page, {
    ...inventoryFixture,
    counts: { ...inventoryFixture.counts, 'curve-r40': 16 },
  });
  await page.goto('editor/');
  // Ready means active, which follows a finished install with every file cached.
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.goto('onboarding/');
  await expect(page.getByRole('heading', { name: 'Your track inventory' })).toBeVisible();

  // Query strings must not fall back to the home page.
  const response = await page.goto('generate/?from=link');
  expect(await response!.text()).toContain('<title>Generate — Lego Train Layout Planner');

  // Generating also needs the background worker's script.
  await page.goto('generate/');
  await page.getByRole('button', { name: 'Generate' }).click();
  await page.getByRole('button', { name: 'Open in editor' }).first().click();
  await page.waitForURL(/editor\/$/);
  await expect(placedPieces(page)).not.toHaveCount(0);
});
