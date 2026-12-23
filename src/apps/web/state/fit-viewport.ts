import type { Layout } from '@track-layout/connection-engine';

import { layoutBounds } from '../rendering/layout-bounds.ts';
import { DEFAULT_VIEWPORT, ZOOM_MIN, type Viewport } from './editor-reducer.ts';

const MARGIN_STUDS = 4;

/** Viewport centring the whole layout, never closer than the default zoom. */
export function fitViewport(layout: Layout, width: number, height: number): Viewport {
  const bounds = layoutBounds(layout, MARGIN_STUDS);
  if (!bounds || width <= 0 || height <= 0) {
    return { ...DEFAULT_VIEWPORT };
  }

  const zoom = Math.max(
    ZOOM_MIN,
    Math.min(
      DEFAULT_VIEWPORT.zoom,
      width / (bounds.maxX - bounds.minX),
      height / (bounds.maxY - bounds.minY),
    ),
  );
  return {
    zoom,
    panX: width / 2 - ((bounds.minX + bounds.maxX) / 2) * zoom,
    panY: height / 2 - ((bounds.minY + bounds.maxY) / 2) * zoom,
  };
}

/** Whether every piece is on screen. */
export function isLayoutVisible(
  layout: Layout,
  viewport: Viewport,
  width: number,
  height: number,
): boolean {
  const bounds = layoutBounds(layout);
  return (
    !bounds ||
    (bounds.minX * viewport.zoom + viewport.panX >= 0 &&
      bounds.minY * viewport.zoom + viewport.panY >= 0 &&
      bounds.maxX * viewport.zoom + viewport.panX <= width &&
      bounds.maxY * viewport.zoom + viewport.panY <= height)
  );
}
