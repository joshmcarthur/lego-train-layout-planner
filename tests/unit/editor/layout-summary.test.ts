import { describe, expect, it } from 'vitest';

import { summariseLayout } from '../../../src/apps/web/state/layout-summary.ts';
import { createLayout, placePiece } from '../connection-engine/layout-builder.ts';

describe('summariseLayout', () => {
  it('counts each kind of piece and measures the space', () => {
    const summary = summariseLayout(
      createLayout([
        placePiece('straight-16', 0, 0, 0),
        placePiece('straight-16', 16, 0, 0),
        placePiece('switch-left', 32, 0, 0),
      ]),
    )!;
    expect(summary.pieces.map(({ id, count }) => [id, count])).toEqual([
      ['straight-16', 2],
      ['switch-left', 1],
    ]);
    expect(summary.total).toBe(3);
  });

  it('converts studs to centimetres', () => {
    // A straight is 16 studs long and 8 wide, and a stud is 8 mm.
    const summary = summariseLayout(createLayout([placePiece('straight-16', 40, -7, 0)]))!;
    expect(summary.studs).toEqual({ width: 16, depth: 8 });
    expect(summary.cm).toEqual({ width: 13, depth: 7 });
  });

  it('has nothing to say about an empty layout', () => {
    expect(summariseLayout(createLayout([]))).toBeNull();
  });
});
