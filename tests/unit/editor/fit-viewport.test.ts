import { describe, expect, it } from 'vitest';

import { DEFAULT_VIEWPORT } from '../../../src/apps/web/state/editor-reducer.ts';
import { fitViewport, isLayoutVisible } from '../../../src/apps/web/state/fit-viewport.ts';
import { buildCurveLoop, createLayout } from '../connection-engine/layout-builder.ts';

describe('fitViewport', () => {
  it('brings an off-screen loop into view', () => {
    const layout = createLayout(buildCurveLoop());

    expect(isLayoutVisible(layout, DEFAULT_VIEWPORT, 700, 400)).toBe(false);
    expect(isLayoutVisible(layout, fitViewport(layout, 700, 400), 700, 400)).toBe(true);
  });

  it('keeps the default view for an empty layout', () => {
    expect(fitViewport(createLayout([]), 700, 400)).toEqual(DEFAULT_VIEWPORT);
  });
});
