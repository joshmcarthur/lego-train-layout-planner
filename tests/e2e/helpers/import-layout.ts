import { expect, type Page } from '@playwright/test';

import type { Placement } from '../../../src/packages/connection-engine/types.ts';
import { createLayout } from '../../unit/connection-engine/layout-builder.ts';
import { placedPieces } from './inventory.ts';

/** Open a layout in the editor through its JSON import. */
export async function importPlacements(page: Page, placements: Placement[]): Promise<void> {
  const layout = createLayout(placements);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'layout.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ schemaVersion: 1, catalogueVersion: layout.catalogueVersion, layout }),
    ),
  });
  await expect(placedPieces(page)).toHaveCount(placements.length);
}
