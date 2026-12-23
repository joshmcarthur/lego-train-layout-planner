import { describe, expect, it } from 'vitest';

import { buildRouteGraph, validateLayout, type Placement } from '@track-layout/connection-engine';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

import { connectToPort, createLayout, placePiece } from './layout-builder.ts';

/** Lay pieces nose to tail from a port; every piece is entered at `a`. */
function chain(start: Placement, portId: string, pieceIds: string[]): Placement[] {
  const placements = [start];
  let from = { instanceId: start.instanceId, portId };
  for (const pieceId of pieceIds) {
    const next = connectToPort(createLayout(placements), from, pieceId, 'a');
    placements.push(next);
    from = { instanceId: next.instanceId, portId: 'b' };
  }
  return placements;
}

function expectClosed(placements: Placement[]): void {
  const layout = createLayout(placements);
  expect(validateLayout(layout, CATALOGUE_V1)).toEqual({ valid: true, issues: [] });
  const graph = buildRouteGraph(layout, CATALOGUE_V1);
  expect(graph.openEnds).toEqual([]);
  expect(graph.closedComponents).toHaveLength(1);
}

const repeat = (pieceId: string, count: number) => Array<string>(count).fill(pieceId);

describe('pieces outside current Lego sets', () => {
  it('sixteen wide curves close a circle', () => {
    expectClosed(chain(placePiece('curve-r56', 0, 0, 0), 'b', repeat('curve-r56', 15)));
  });

  it('short straights add up to a full straight on the other side', () => {
    expectClosed(
      chain(placePiece('straight-16', 0, 0, 0), 'b', [
        ...repeat('curve-r40', 8),
        'straight-8',
        'straight-4',
        'straight-4',
        ...repeat('curve-r40', 8),
      ]),
    );
  });

  it('a crossing makes a figure of eight', () => {
    const lobe = [...repeat('straight-16', 2), ...repeat('curve-r40', 12), ...repeat('straight-16', 2)];
    const crossing = placePiece('crossing-16', 0, 0, 0);
    // Both lobes turn right: one leaves east, the other leaves west.
    const east = chain(crossing, 'c', lobe);
    const west = chain(crossing, 'a', lobe).slice(1);
    expectClosed([...east, ...west]);
  });
});
