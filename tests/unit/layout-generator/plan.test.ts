import {
  CURVE_R40,
  getTransformedGeometry,
  STRAIGHT_16,
  type Heading,
  type PieceDefinition,
} from '@track-layout/piece-catalogue';
import { describe, expect, it } from 'vitest';

import {
  CURVES_PER_LOOP,
  drawFigureEightPlan,
  drawLinePlan,
  drawLoopPlan,
  planKey,
  type PieceBudget,
  type TrackPlan,
} from '../../../src/packages/layout-generator/plan.ts';
import { createRandom } from '../../../src/packages/layout-generator/random.ts';

/** Where a plan's main line ends, walked with real piece geometry. */
function walk(plan: TrackPlan) {
  const end = { x: 0, y: 0, heading: 0 };
  const lay = (piece: PieceDefinition, entry: string, exit: string): void => {
    const rotation = piece.allowedRotations.find((candidate) => {
      const port = getTransformedGeometry(piece, candidate).ports.find((p) => p.id === entry)!;
      return port.facing === (end.heading + 8) % 16;
    }) as Heading;
    const { ports } = getTransformedGeometry(piece, rotation);
    const from = ports.find((port) => port.id === entry)!;
    const to = ports.find((port) => port.id === exit)!;
    end.x += to.position.x - from.position.x;
    end.y += to.position.y - from.position.y;
    end.heading = to.facing;
  };

  plan.slots.forEach((tokens, slot) => {
    for (const token of tokens) {
      // A switch is two straights long; a passing loop also has straights between.
      // A crossing is as long as a straight.
      const straights =
        typeof token === 'string' ? 1 : token.kind === 'passing' ? 6 + token.length : 2;
      for (let i = 0; i < straights; i++) {
        lay(STRAIGHT_16, 'a', 'b');
      }
    }
    if (plan.turns[slot]! > 0) {
      lay(CURVE_R40, 'a', 'b');
    } else {
      lay(CURVE_R40, 'b', 'a');
    }
  });
  return end;
}

function countPieces(plan: TrackPlan): PieceBudget {
  const used = { straights: 0, curves: plan.turns.length, switchesLeft: 0, switchesRight: 0, crossings: 0 };
  for (const token of plan.slots.flat()) {
    if (token === 'straight') {
      used.straights += 1;
    } else if (token === 'crossing') {
      // Listed once for each way over the piece.
      used.crossings += 0.5;
    } else if (token.kind === 'passing') {
      used.straights += 2 + 2 * token.length;
      used.curves += 2;
      used.switchesLeft += 1;
      used.switchesRight += 1;
    } else {
      used.straights += token.length;
      used.curves += token.parallel ? 1 : 0;
      used[token.hand === 'left' ? 'switchesLeft' : 'switchesRight'] += 1;
    }
  }
  return used;
}

describe('drawLoopPlan', () => {
  it.each([
    { straights: 0, curves: 16, switchesLeft: 0, switchesRight: 0, crossings: 0 },
    { straights: 7, curves: 19, switchesLeft: 1, switchesRight: 0, crossings: 0 },
    { straights: 24, curves: 36, switchesLeft: 2, switchesRight: 2, crossings: 0 },
  ])('always closes and stays within %o', (budget) => {
    const random = createRandom(1);
    let drawn = 0;
    for (let attempt = 0; attempt < 500; attempt++) {
      const plan = drawLoopPlan(budget, random);
      if (!plan) {
        continue;
      }
      drawn += 1;
      const end = walk(plan);
      expect(end.x).toBeCloseTo(0, 6);
      expect(end.y).toBeCloseTo(0, 6);
      expect(end.heading).toBe(0);
      for (const [piece, count] of Object.entries(countPieces(plan))) {
        expect(count, piece).toBeLessThanOrEqual(budget[piece as keyof PieceBudget]);
      }
    }
    expect(drawn).toBeGreaterThan(50);
  });

  it('needs enough curves for a full turn', () => {
    const budget = { straights: 9, curves: CURVES_PER_LOOP - 1, switchesLeft: 0, switchesRight: 0, crossings: 0 };
    expect(drawLoopPlan(budget, createRandom(1))).toBeNull();
  });
});

describe('drawFigureEightPlan', () => {
  it.each([
    { straights: 8, curves: 24, switchesLeft: 0, switchesRight: 0, crossings: 1 },
    { straights: 30, curves: 40, switchesLeft: 2, switchesRight: 2, crossings: 1 },
  ])('always closes, crosses itself once and stays within %o', (budget) => {
    const random = createRandom(1);
    let drawn = 0;
    for (let attempt = 0; attempt < 500; attempt++) {
      const plan = drawFigureEightPlan(budget, random);
      if (!plan) {
        continue;
      }
      drawn += 1;
      const end = walk(plan);
      expect(end.x).toBeCloseTo(0, 6);
      expect(end.y).toBeCloseTo(0, 6);
      expect(end.heading).toBe(0);
      const used = countPieces(plan);
      expect(used.crossings).toBe(1);
      for (const [piece, count] of Object.entries(used)) {
        expect(count, piece).toBeLessThanOrEqual(budget[piece as keyof PieceBudget]);
      }
    }
    expect(drawn).toBeGreaterThan(50);
  });
});

describe('drawLinePlan', () => {
  it('stays within the pieces available', () => {
    const budget = { straights: 9, curves: 12, switchesLeft: 1, switchesRight: 2, crossings: 0 };
    const random = createRandom(1);
    for (let attempt = 0; attempt < 500; attempt++) {
      const plan = drawLinePlan(budget, random);
      expect(plan.closed).toBe(false);
      expect(plan.slots).toHaveLength(plan.turns.length + 1);
      for (const [piece, count] of Object.entries(countPieces(plan))) {
        expect(count, piece).toBeLessThanOrEqual(budget[piece as keyof PieceBudget]);
      }
    }
  });
});

describe('planKey', () => {
  it('tells apart plans that differ in one detail', () => {
    const line = (slots: TrackPlan['slots'], turns: number[] = []): TrackPlan => ({
      closed: false,
      turns,
      slots,
    });
    const spur = { kind: 'spur', hand: 'left', facing: true, parallel: true, length: 1 } as const;
    const plans = [
      line([['straight']]),
      line([['straight', 'straight']]),
      line([['straight'], []], [1]),
      line([['straight'], []], [-1]),
      line([[], ['straight']], [1]),
      line([[spur]]),
      line([[{ ...spur, hand: 'right' }]]),
      line([[{ ...spur, facing: false }]]),
      line([[{ ...spur, parallel: false }]]),
      line([[{ ...spur, length: 2 }]]),
      line([[{ kind: 'passing', side: 'left', length: 1 }]]),
      line([[{ kind: 'passing', side: 'right', length: 1 }]]),
    ];
    expect(new Set(plans.map(planKey)).size).toBe(plans.length);
    expect(planKey(line([['straight']]))).toBe(planKey(plans[0]!));
  });
});
