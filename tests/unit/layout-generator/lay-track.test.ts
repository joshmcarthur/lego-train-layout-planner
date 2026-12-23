import { buildRouteGraph, classifyPorts, validateLayout } from '@track-layout/connection-engine';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';
import { describe, expect, it } from 'vitest';

import {
  CollisionGrid,
  layTrack,
  levelHeading,
  toPlacements,
} from '../../../src/packages/layout-generator/lay-track.ts';
import { drawLoopPlan, type Feature } from '../../../src/packages/layout-generator/plan.ts';
import { createRandom } from '../../../src/packages/layout-generator/random.ts';
import { buildTransitTable } from '../../../src/packages/layout-generator/transits.ts';
import { createLayout } from '../connection-engine/layout-builder.ts';

const transits = buildTransitTable(CATALOGUE_V1);
const grid = new CollisionGrid();

describe('layTrack', () => {
  it('agrees with the connection engine about overlaps and joins', () => {
    const random = createRandom(1);
    const budget = { straights: 24, curves: 36, switchesLeft: 2, switchesRight: 2, crossings: 0 };
    const seen = { clear: 0, overlapping: 0 };
    while (seen.clear < 40 || seen.overlapping < 40) {
      const plan = drawLoopPlan(budget, random);
      if (!plan) {
        continue;
      }
      const track = layTrack(plan, transits);
      const layout = createLayout(toPlacements(track));
      const { valid, issues } = validateLayout(layout, CATALOGUE_V1);

      if (grid.hasOverlap(track.pieces)) {
        seen.overlapping += 1;
        expect(issues.some((issue) => issue.code === 'OVERLAP')).toBe(true);
        continue;
      }
      seen.clear += 1;
      expect(valid).toBe(true);
      expect(buildRouteGraph(layout, CATALOGUE_V1).closedComponents).toHaveLength(1);
      // Every planned join is a real one.
      const planned = track.pieces.reduce((sum, piece) => sum + piece.links.length, 0) / 2;
      expect(classifyPorts(layout, CATALOGUE_V1).connectionEdges).toHaveLength(planned);
    }
  });

  it.each<[Feature, number, number]>([
    [{ kind: 'passing', side: 'left', length: 2 }, 10, 2],
    [{ kind: 'passing', side: 'right', length: 0 }, 6, 2],
    [{ kind: 'spur', hand: 'left', facing: true, parallel: true, length: 2 }, 4, 3],
    [{ kind: 'spur', hand: 'right', facing: false, parallel: false, length: 1 }, 2, 3],
  ])('lays %o', (feature, pieces, openEnds) => {
    const track = layTrack({ closed: false, turns: [], slots: [[feature]] }, transits);
    const layout = createLayout(toPlacements(track));
    expect(layout.placements).toHaveLength(pieces);
    expect(validateLayout(layout, CATALOGUE_V1).valid).toBe(true);
    const graph = buildRouteGraph(layout, CATALOGUE_V1);
    expect(graph.components).toHaveLength(1);
    expect(graph.openEnds).toHaveLength(openEnds);
  });

  it('turns the layout so most straights run east to west', () => {
    const plan = { closed: false, turns: [1, 1, 1], slots: [['straight'], [], [], Array(4).fill('straight')] } as const;
    const lay = (heading?: Parameters<typeof layTrack>[2]) =>
      layTrack({ ...plan, turns: [...plan.turns], slots: plan.slots.map((slot) => [...slot]) }, transits, heading);
    const level = lay(levelHeading(lay()));
    expect(level.pieces.at(-1)!.transit.rotation % 8).toBe(0);
  });
});
