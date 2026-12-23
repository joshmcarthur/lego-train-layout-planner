import { expect, test } from '@playwright/test';

import { clearAppStorage } from '../helpers/inventory.ts';

test('first visit routes through onboarding to editor', async ({ page }) => {
  await clearAppStorage(page);
  await page.goto('');
  await page.waitForURL(/onboarding\/$/);
  await page.waitForSelector('inventory-onboarding');

  await expect(page.getByLabel('Random inventory')).toHaveValue('medium');
  await page.getByLabel('Random inventory').selectOption('small');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByLabel('Straight Track 16', { exact: true })).not.toHaveValue('0');

  await page.getByRole('button', { name: 'Continue to editor' }).click();

  await page.waitForURL(/editor\/$/);
  await page.waitForSelector('[data-testid="editor-canvas"]');
  await expect(page.getByRole('heading', { name: 'Editor' })).toBeVisible();
});

test('piece counts can be stepped and cleared', async ({ page }) => {
  await clearAppStorage(page);
  await page.goto('onboarding/');
  const straights = page.getByLabel('Straight Track 16', { exact: true });
  const remove = page.getByRole('button', { name: 'Remove one Straight Track 16' });

  await expect(remove).toBeDisabled();
  await page.getByRole('button', { name: 'Add one Straight Track 16' }).click();
  await expect(straights).toHaveValue('1');
  await expect(page.getByText('1 piece, 16 more curved tracks needed for a loop')).toBeVisible();

  await page.getByLabel('Curved Track R40 22.5°', { exact: true }).fill('16');
  await expect(page.getByText('17 pieces, enough curves for a loop')).toBeVisible();

  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(straights).toHaveValue('0');
  await page.getByRole('button', { name: 'Continue to editor' }).click();
  await expect(page.getByText('Add a set or at least one piece first.')).toBeVisible();
});

test('track can be added by set', async ({ page }) => {
  await clearAppStorage(page);
  await page.goto('onboarding/');
  await page.getByRole('button', { name: 'Add one Straight Track 16' }).click();
  await page.getByRole('button', { name: /Passenger Train 60197/ }).click();
  await page.getByRole('button', { name: /Switch Tracks 60238/ }).click();
  await expect(page.getByLabel('Straight Track 16', { exact: true })).toHaveValue('5');
  await expect(page.getByText('27 pieces, enough curves for a loop')).toBeVisible();

  await page.getByRole('button', { name: 'Continue to editor' }).click();
  await page.waitForURL(/editor\/$/);
  await expect(page.getByTestId('palette-switch-left')).toContainText('1');
});
