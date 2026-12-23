import { buildRouteGraph, validateLayout } from '@track-layout/connection-engine';
import { createInventory } from '@track-layout/inventory';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';
import {
  canonicalHash,
  handleWorkerRequest,
  searchLayouts,
} from '@track-layout/layout-generator';
import { describe, expect, it } from 'vitest';

import { connectToPort, createLayout } from '../connection-engine/layout-builder.ts';

function inventory(counts: Record<string, number>) {
  return createInventory(counts, CATALOGUE_V1);
}

describe('searchLayouts', () => {
  it('returns one colinear layout for two straights', () => {
    const result = searchLayouts(inventory({ 'straight-16': 2 }), {
      seed: 42,
      maxResults: 12,
    });

    expect(result.candidates.length).toBeGreaterThanOrEqual(1);
    const layout = result.candidates[0]!;
    expect(layout.placements).toHaveLength(2);
    expect(layout.placements.every((p) => p.pieceId === 'straight-16')).toBe(true);
  });

  it('returns empty result below minPieces for a single straight', () => {
    const result = searchLayouts(inventory({ 'straight-16': 1 }), { seed: 42 });

    expect(result.candidates).toHaveLength(0);
    expect(result.message).toBe('No valid layout found');
  });

  it('returns immediate empty result for empty inventory', () => {
    const result = searchLayouts(inventory({}), { seed: 42 });

    expect(result.candidates).toHaveLength(0);
    expect(result.exhausted).toBe(true);
    expect(result.message).toBe('No valid layout found');
    expect(result.explored).toBe(0);
  });

  it('finds a closed loop with sixteen curves', () => {
    const result = searchLayouts(inventory({ 'curve-r40': 16 }), {
      seed: 7,
      timeoutMs: 20000,
      maxNodesExplored: 150000,
      maxResults: 12,
    });

    expect(result.candidates.length).toBeGreaterThan(0);
    const hasClosed = result.candidates.some(
      (layout) => buildRouteGraph(layout, CATALOGUE_V1).closedComponents.length > 0,
    );
    expect(hasClosed).toBe(true);
  }, 25000);

  it('returns open candidates only for fifteen curves', () => {
    const result = searchLayouts(inventory({ 'curve-r40': 15 }), {
      seed: 7,
      timeoutMs: 8000,
      maxNodesExplored: 80000,
      maxResults: 12,
    });

    if (result.candidates.length > 0) {
      for (const layout of result.candidates) {
        expect(buildRouteGraph(layout, CATALOGUE_V1).closedComponents).toHaveLength(0);
      }
    }
  }, 15000);

  it('is deterministic for the same seed', () => {
    const inv = inventory({ 'straight-16': 4 });
    const options = { seed: 99, maxResults: 6, timeoutMs: 5000, maxNodesExplored: 10000 };

    const first = searchLayouts(inv, options);
    const second = searchLayouts(inv, options);

    expect(first.candidates.map((l) => canonicalHash(l, CATALOGUE_V1))).toEqual(
      second.candidates.map((l) => canonicalHash(l, CATALOGUE_V1)),
    );
  }, 15000);

  it('returns partial results on timeout when layouts were found', () => {
    const result = searchLayouts(inventory({ 'straight-16': 8, 'curve-r40': 8 }), {
      seed: 1,
      timeoutMs: 1,
      maxNodesExplored: 100000,
      maxResults: 12,
    });

    expect(result.exhausted).toBe(true);
  });
});

describe('generated layouts', () => {
  const counts = { 'straight-16': 16, 'curve-r40': 24, 'switch-left': 1, 'switch-right': 1 };

  it.each([1, 2, 3])('are valid loops within the inventory (seed %i)', (seed) => {
    const { candidates } = searchLayouts(inventory(counts), { seed });

    expect(candidates).toHaveLength(12);
    for (const layout of candidates) {
      expect(validateLayout(layout, CATALOGUE_V1).valid).toBe(true);
      const graph = buildRouteGraph(layout, CATALOGUE_V1);
      expect(graph.components).toHaveLength(1);
      expect(graph.closedComponents).toHaveLength(1);
      for (const [pieceId, available] of Object.entries(counts)) {
        const used = layout.placements.filter((p) => p.pieceId === pieceId).length;
        expect(used).toBeLessThanOrEqual(available);
      }
    }
    const hashes = candidates.map((layout) => canonicalHash(layout, CATALOGUE_V1));
    expect(new Set(hashes).size).toBe(candidates.length);
  });

  it('use most of the pieces', () => {
    const { candidates } = searchLayouts(inventory(counts), { seed: 1 });
    expect(candidates[0]!.placements.length).toBeGreaterThanOrEqual(38);
  });

  it('leave open ends only at spurs', () => {
    const { candidates } = searchLayouts(
      inventory({ 'straight-16': 12, 'curve-r40': 20 }),
      { seed: 1 },
    );
    for (const layout of candidates) {
      expect(buildRouteGraph(layout, CATALOGUE_V1).openEnds).toHaveLength(0);
    }
  });

  it('explain why a loop is impossible with too few curves', () => {
    const result = searchLayouts(inventory({ 'straight-16': 4, 'curve-r40': 8 }), { seed: 1 });
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.message).toContain('at least 16 curves');
  });

  it('stay within the save limit for the largest inventory', () => {
    const result = searchLayouts(
      inventory({ 'straight-16': 999, 'curve-r40': 999, 'switch-left': 999, 'switch-right': 999 }),
      { seed: 1, maxNodesExplored: 500 },
    );
    expect(result.candidates.length).toBeGreaterThan(0);
    for (const layout of result.candidates) {
      expect(layout.placements.length).toBeLessThanOrEqual(250);
    }
  });
});

describe('figures of eight', () => {
  const isEight = (layout: { placements: Array<{ pieceId: string }> }) =>
    layout.placements.some((p) => p.pieceId === 'crossing-16');

  it('uses the smallest set that can make one', () => {
    const { candidates } = searchLayouts(
      inventory({ 'straight-16': 8, 'curve-r40': 24, 'crossing-16': 1 }),
      { seed: 1 },
    );
    const eight = candidates.find(isEight)!;
    expect(eight.placements).toHaveLength(33);
    expect(validateLayout(eight, CATALOGUE_V1)).toEqual({ valid: true, issues: [] });
    expect(buildRouteGraph(eight, CATALOGUE_V1).openEnds).toEqual([]);
  });

  it.each([1, 2, 3])('are offered alongside plain loops (seed %i)', (seed) => {
    const counts = {
      'straight-16': 24,
      'curve-r40': 36,
      'switch-left': 1,
      'switch-right': 1,
      'crossing-16': 2,
    };
    const { candidates } = searchLayouts(inventory(counts), { seed });
    const eights = candidates.filter(isEight);
    expect(eights.length).toBeGreaterThanOrEqual(3);
    expect(eights.length).toBeLessThan(candidates.length);
    for (const layout of eights) {
      expect(validateLayout(layout, CATALOGUE_V1).valid).toBe(true);
      const graph = buildRouteGraph(layout, CATALOGUE_V1);
      // One circuit through the crossing both ways, not two separate loops.
      expect(graph.components).toHaveLength(1);
      expect(graph.closedComponents).toHaveLength(1);
      const crossing = layout.placements.find((p) => p.pieceId === 'crossing-16')!;
      expect(graph.openEnds.filter((id) => id.startsWith(`${crossing.instanceId}:`))).toEqual([]);
      for (const [pieceId, available] of Object.entries(counts)) {
        const used = layout.placements.filter((p) => p.pieceId === pieceId).length;
        expect(used).toBeLessThanOrEqual(available);
      }
    }
  });

  it.each([
    { 'straight-16': 7, 'curve-r40': 24 },
    { 'straight-16': 8, 'curve-r40': 23 },
  ])('explain what is missing for %o', (counts) => {
    const result = searchLayouts(inventory({ ...counts, 'crossing-16': 1 }), { seed: 1 });
    expect(result.candidates.length).toBeGreaterThan(0);
    expect(result.candidates.some(isEight)).toBe(false);
    expect(result.message).toContain('24 curves and 8 full straights');
  });
});

describe('canonicalHash', () => {
  /** A straight with another piece joined to its far end. */
  function straightThen(pieceId: string, portId: string) {
    const start = createLayout([
      { instanceId: 'a', pieceId: 'straight-16', x: 0, y: 0, rotation: 0 },
    ]);
    const next = connectToPort(start, { instanceId: 'a', portId: 'b' }, pieceId, portId);
    return createLayout([...start.placements, next]);
  }

  it('matches mirror images, but not different track', () => {
    // Joined by its other end, the same curve bends the other way.
    const right = canonicalHash(straightThen('curve-r40', 'a'), CATALOGUE_V1);
    const left = canonicalHash(straightThen('curve-r40', 'b'), CATALOGUE_V1);
    expect(left).toBe(right);
    expect(canonicalHash(straightThen('straight-16', 'a'), CATALOGUE_V1)).not.toBe(right);
  });

  it('matches mirrored switches, which are different pieces', () => {
    expect(canonicalHash(straightThen('switch-left', 'a'), CATALOGUE_V1)).toBe(
      canonicalHash(straightThen('switch-right', 'a'), CATALOGUE_V1),
    );
  });

  it('matches the same track laid from either end', () => {
    expect(canonicalHash(straightThen('straight-16', 'b'), CATALOGUE_V1)).toBe(
      canonicalHash(straightThen('straight-16', 'a'), CATALOGUE_V1),
    );
  });

  it('treats translated layouts as duplicates', () => {
    const layoutA = createLayout([
      {
        instanceId: 'a-1',
        pieceId: 'straight-16',
        x: 0,
        y: 0,
        rotation: 0,
      },
      {
        instanceId: 'a-2',
        pieceId: 'straight-16',
        x: 16,
        y: 0,
        rotation: 0,
      },
    ]);

    const layoutB = createLayout([
      {
        instanceId: 'b-1',
        pieceId: 'straight-16',
        x: 100,
        y: 50,
        rotation: 0,
      },
      {
        instanceId: 'b-2',
        pieceId: 'straight-16',
        x: 116,
        y: 50,
        rotation: 0,
      },
    ]);

    expect(canonicalHash(layoutA, CATALOGUE_V1)).toBe(canonicalHash(layoutB, CATALOGUE_V1));
  });
});

describe('handleWorkerRequest', () => {
  it('round-trips worker messages', () => {
    const messages: unknown[] = [];

    const done = handleWorkerRequest(
      {
        type: 'search',
        inventory: inventory({ 'straight-16': 2 }),
        options: {
          maxResults: 4,
          timeoutMs: 5000,
          maxNodesExplored: 50000,
          preferClosedLoops: true,
          minPieces: 2,
          seed: 42,
        },
      },
      (message) => {
        messages.push(message);
      },
    );

    expect(done).not.toBeNull();
    expect(done?.status).toBe('done');
    expect(messages.some((m) => (m as { status: string }).status === 'progress')).toBe(true);
    expect(messages.at(-1)).toMatchObject({ status: 'done' });
  });
});
