import { describe, expect, it } from 'vitest';

import { classifyPorts } from '@track-layout/connection-engine';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

import { createLayout, placePiece } from './layout-builder.ts';

/** Two straights end to end, the second moved along the track by `gap`. */
function straightsWithGap(offset: number, gap: number) {
  return createLayout([
    placePiece('straight-16', offset, offset, 0, 'a'),
    placePiece('straight-16', offset + 16 + gap, offset, 0, 'b'),
  ]);
}

describe('classifyPorts', () => {
  // Offsets put the joint on, beside and across the edges of the lookup cells.
  it.each([0, 0.5, 0.999, -16, -16.001, -40.25])('finds joints at offset %f', (offset) => {
    const { connectionEdges, issues } = classifyPorts(straightsWithGap(offset, 0), CATALOGUE_V1);
    expect(connectionEdges).toHaveLength(1);
    expect(issues.filter((issue) => issue.code !== 'OPEN_END')).toEqual([]);
  });

  it.each([-0.6, 0.6])('reports a near miss across a cell edge (gap %f)', (gap) => {
    for (const offset of [0, 0.5, -16]) {
      const { issues } = classifyPorts(straightsWithGap(offset, gap), CATALOGUE_V1);
      expect(issues.some((issue) => issue.code === 'PORT_NEAR_MISS')).toBe(true);
    }
  });

  it('ignores ports further apart than a near miss', () => {
    const { issues } = classifyPorts(straightsWithGap(0.5, 1.1), CATALOGUE_V1);
    expect(issues.every((issue) => issue.code === 'OPEN_END')).toBe(true);
  });
});
