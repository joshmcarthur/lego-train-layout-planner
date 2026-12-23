import { expect, test } from '@playwright/test';

import { placedPieces, setupInventory } from '../helpers/inventory.ts';

test('a crossing added from the editor appears in the palette and can be placed', async ({
  page,
}) => {
  await setupInventory(page);
  await page.goto('editor/');
  await expect(page.getByTestId('palette-straight-16')).toBeVisible();
  await expect(page.getByTestId('palette-crossing-16')).toHaveCount(0);

  await page.getByRole('button', { name: 'Inventory', exact: true }).click();
  await page.getByText('Other brands and older track').click();
  await page.getByRole('button', { name: 'Add one Crossing 90°' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();

  await page.getByTestId('palette-crossing-16').click();
  await page.getByTestId('editor-canvas').click({ position: { x: 300, y: 300 } });
  await expect(placedPieces(page)).toHaveCount(1);
});
