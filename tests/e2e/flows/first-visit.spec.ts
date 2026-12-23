import { expect, test, type Page } from '@playwright/test';

import { clearAppStorage, placedPieces, setupInventory } from '../helpers/inventory.ts';

async function openOnboarding(page: Page): Promise<void> {
  await clearAppStorage(page);
  await page.goto('');
  await page.waitForURL(/onboarding\/$/);
  await expect(page.getByText(/^One idea, using \d+ of \d+ pieces/)).toBeVisible();
}

test('first visit opens on a random collection that can be shuffled', async ({ page }) => {
  await openOnboarding(page);
  const collection = page.locator('inventory-onboarding section.preview h2');
  const first = await collection.textContent();

  await page.getByRole('button', { name: 'Shuffle collection' }).click();
  await expect(collection).not.toHaveText(first!);
});

test('first visit can start with the example layout', async ({ page }) => {
  await openOnboarding(page);
  const pieces = await page.locator('layout-thumbnail g.piece').count();
  expect(pieces).toBeGreaterThanOrEqual(16);

  await page.getByRole('button', { name: 'Start with this layout' }).click();
  await page.waitForURL(/editor\/$/);
  await expect(placedPieces(page)).toHaveCount(pieces);
});

test('adding a set replaces the random collection, then adds up', async ({ page }) => {
  await openOnboarding(page);
  await page.getByRole('button', { name: /Passenger Train 60197/ }).click();
  await expect(page.getByLabel('Straight Track 16', { exact: true })).toHaveValue('4');
  await page.getByRole('button', { name: /Switch Tracks 60238/ }).click();
  await expect(page.getByLabel('Straight Track 16', { exact: true })).toHaveValue('4');
  await page.getByRole('button', { name: 'Add one Straight Track 16' }).click();
  await expect(page.getByLabel('Straight Track 16', { exact: true })).toHaveValue('5');

  await page.getByRole('button', { name: 'Start with an empty editor' }).click();
  await page.waitForURL(/editor\/$/);
  await expect(page.getByRole('heading', { name: 'Editor' })).toBeVisible();
  await expect(placedPieces(page)).toHaveCount(0);
  await expect(page.getByTestId('palette-switch-left')).toContainText('1');
  await expect(page.getByTestId('palette-crossing-16')).toHaveCount(0);
});

test('returning visitors keep their own inventory', async ({ page }) => {
  await setupInventory(page);
  await page.goto('onboarding/');
  await expect(page.getByLabel('Straight Track 16', { exact: true })).toHaveValue('4');
  await expect(page.getByRole('button', { name: 'Shuffle collection' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start with this layout' })).toHaveCount(0);
});

test('a crossing added from the editor appears in the palette and can be placed', async ({
  page,
}) => {
  await setupInventory(page);
  await page.goto('editor/');
  await page.getByRole('button', { name: 'Inventory', exact: true }).click();
  await page.getByText('Other brands and older track').click();
  await page.getByRole('button', { name: 'Add one Crossing 90°' }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).last().click();
  await page.getByTestId('palette-crossing-16').click();
  await page.getByTestId('editor-canvas').click({ position: { x: 300, y: 300 } });
  await expect(placedPieces(page)).toHaveCount(1);
});
