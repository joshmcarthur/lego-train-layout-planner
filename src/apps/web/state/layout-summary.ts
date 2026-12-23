import type { Layout } from '@track-layout/connection-engine';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

import { layoutBounds } from '../rendering/layout-bounds.ts';

const CM_PER_STUD = 0.8;

export interface LayoutSummary {
  pieces: Array<{ id: string; name: string; count: number }>;
  total: number;
  /** Space the track covers, rounded up. */
  studs: { width: number; depth: number };
  cm: { width: number; depth: number };
}

/** What someone needs to gather and clear space for; null when nothing is placed. */
export function summariseLayout(layout: Layout): LayoutSummary | null {
  const bounds = layoutBounds(layout);
  if (!bounds) {
    return null;
  }

  const pieces = CATALOGUE_V1.all()
    .map(({ id, name }) => ({
      id,
      name,
      count: layout.placements.filter((placement) => placement.pieceId === id).length,
    }))
    .filter(({ count }) => count > 0);
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxY - bounds.minY;

  return {
    pieces,
    total: layout.placements.length,
    studs: { width, depth },
    cm: { width: Math.ceil(width * CM_PER_STUD), depth: Math.ceil(depth * CM_PER_STUD) },
  };
}
