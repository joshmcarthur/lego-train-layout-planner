import { CATALOGUE_V1, type Heading } from '@track-layout/piece-catalogue';
import { describe, expect, it } from 'vitest';

import { layTrack } from '../../../src/packages/layout-generator/lay-track.ts';
import type { TrackPlan } from '../../../src/packages/layout-generator/plan.ts';
import {
  pickDiverse,
  rankPlan,
  type RankedPlan,
} from '../../../src/packages/layout-generator/rank.ts';
import { buildTransitTable } from '../../../src/packages/layout-generator/transits.ts';

const transits = buildTransitTable(CATALOGUE_V1);

/** An oval with `sides` straights along each side. */
function oval(sides: number, turn = 1): TrackPlan {
  const slots: TrackPlan['slots'] = Array.from({ length: 16 }, () => []);
  slots[0] = Array(sides).fill('straight');
  slots[8] = Array(sides).fill('straight');
  return { closed: true, turns: Array(16).fill(turn), slots };
}

function rank(plan: TrackPlan, heading: Heading = 0): RankedPlan {
  return rankPlan(plan, layTrack(plan, transits, heading), { pieces: 40, switches: 2 });
}

describe('rankPlan', () => {
  it('prefers using more pieces and switches', () => {
    expect(rank(oval(4)).score).toBeGreaterThan(rank(oval(2)).score);

    const withSwitches = oval(4);
    // A passing loop with one parallel straight is seven straights long.
    withSwitches.slots[0] = [{ kind: 'passing', side: 'left', length: 1 }];
    withSwitches.slots[8] = Array(7).fill('straight');
    expect(rank(withSwitches).score).toBeGreaterThan(rank(oval(7)).score);
  });

  it('gives a layout the same shape when rotated or mirrored', () => {
    const { shape } = rank(oval(3));
    for (const other of [rank(oval(3), 5), rank(oval(3, -1))]) {
      other.shape.forEach((value, index) => expect(value).toBeCloseTo(shape[index]!, 6));
    }
    expect(rank(oval(6)).shape[0]).not.toBeCloseTo(shape[0]!, 1);
  });
});

describe('pickDiverse', () => {
  const candidate = (score: number, ...shape: number[]): RankedPlan => ({
    plan: oval(1),
    score,
    shape,
  });
  const best = candidate(1, 0, 0);
  const lookalike = candidate(0.98, 0.01, 0);
  const different = candidate(0.8, 3, 3);

  it('takes a different layout before a slightly better lookalike', () => {
    expect(pickDiverse([lookalike, different, best], 2, () => true)).toEqual([best, different]);
  });

  it('replaces rejected layouts with the next best', () => {
    const picked = pickDiverse([best, lookalike, different], 2, (item) => item !== best);
    expect(picked).toEqual([lookalike, different]);
  });

  it('stops when there is nothing left', () => {
    expect(pickDiverse([best], 5, () => true)).toEqual([best]);
  });
});
