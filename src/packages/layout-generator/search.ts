import {
  LAYOUT_SCHEMA_VERSION,
  validateLayout,
  type Layout,
} from '@track-layout/connection-engine';
import type { Inventory } from '@track-layout/inventory';
import { CATALOGUE_V1, type PieceCatalogue } from '@track-layout/piece-catalogue';

import { canonicalHash } from './dedupe.ts';
import { CollisionGrid, layTrack, levelHeading, toPlacements } from './lay-track.ts';
import {
  canMakeFigureEight,
  CURVES_PER_FIGURE_EIGHT,
  CURVES_PER_LOOP,
  drawFigureEightPlan,
  drawLinePlan,
  drawLoopPlan,
  planKey,
  STRAIGHTS_PER_FIGURE_EIGHT,
  type PieceBudget,
  type TrackPlan,
} from './plan.ts';
import { createRandom } from './random.ts';
import { pickDiverse, rankPlan, type RankedPlan } from './rank.ts';
import { buildTransitTable } from './transits.ts';
import {
  defaultGeneratorOptions,
  type GeneratorOptions,
  type GeneratorProgress,
  type GeneratorResult,
} from './types.ts';

/** Largest layout worth generating; also well inside the save-file limit. */
export const MAX_GENERATED_PIECES = 250;
const POOL_LIMIT = 1000;
/** Give up early once this many attempts in a row bring nothing new. */
const STALE_ATTEMPTS = 3000;
/** Attempts between clock checks and progress reports. */
const CHECK_INTERVAL = 64;

function emptyResult(message: string): GeneratorResult {
  return { candidates: [], exhausted: true, explored: 0, message };
}

/** Scale very large inventories down to something that can be laid out. */
function toBudget(inventory: Inventory): PieceBudget {
  const count = (key: string): number => inventory.counts[key] ?? 0;
  const switchesLeft = Math.min(count('switch-left'), 4);
  const switchesRight = Math.min(count('switch-right'), 4);
  // Plans hold one crossing at most.
  const crossings = Math.min(count('crossing-16'), 1);
  const curves = Math.min(count('curve-r40'), 100);
  const straights = Math.min(
    count('straight-16'),
    MAX_GENERATED_PIECES - switchesLeft - switchesRight - crossings - curves,
  );
  return { straights, curves, switchesLeft, switchesRight, crossings };
}

export function searchLayouts(
  inventory: Inventory,
  options: Partial<GeneratorOptions> = {},
  catalogue: PieceCatalogue = CATALOGUE_V1,
  callbacks?: {
    onProgress?: (progress: GeneratorProgress) => void;
    signal?: AbortSignal;
  },
): GeneratorResult {
  const resolved = defaultGeneratorOptions(options);
  const budget = toBudget(inventory);
  const switches = budget.switchesLeft + budget.switchesRight;
  const canCross = canMakeFigureEight(budget);
  const totals = {
    // A crossing with too little track to go round it is no use to any layout.
    pieces: budget.straights + budget.curves + switches + (canCross ? 1 : 0),
    switches,
  };

  if (totals.pieces === 0) {
    return emptyResult('No valid layout found');
  }

  const canLoop = budget.curves >= CURVES_PER_LOOP;
  const random = createRandom(resolved.seed ?? 1);
  const transits = buildTransitTable(catalogue);
  const grid = new CollisionGrid();
  const seen = new Set<string>();
  const startTime = Date.now();

  const figureEights: RankedPlan[] = [];
  const others: RankedPlan[] = [];
  let explored = 0;
  let found = 0;
  let lastNewAt = 0;
  let stoppedEarly = false;

  while (explored < resolved.maxNodesExplored && explored - lastNewAt < STALE_ATTEMPTS) {
    if (explored % CHECK_INTERVAL === 0) {
      const elapsedMs = Date.now() - startTime;
      if (callbacks?.signal?.aborted || (explored > 0 && elapsedMs >= resolved.timeoutMs)) {
        stoppedEarly = true;
        break;
      }
      callbacks?.onProgress?.({ explored, found, elapsedMs });
    }
    explored += 1;

    const wantLoop = canLoop && (resolved.preferClosedLoops || random.chance(0.5));
    const eight = wantLoop && canCross && random.chance(0.5);
    let plan: TrackPlan | null;
    if (!wantLoop) {
      plan = drawLinePlan(budget, random);
    } else if (eight) {
      plan = drawFigureEightPlan(budget, random);
    } else {
      plan = drawLoopPlan(budget, random);
    }
    if (!plan) {
      continue;
    }

    const key = planKey(plan);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);

    const track = layTrack(plan, transits);
    if (track.pieces.length < resolved.minPieces || grid.hasOverlap(track.pieces)) {
      continue;
    }

    found += 1;
    lastNewAt = explored;
    const pool = eight ? figureEights : others;
    pool.push(rankPlan(plan, track, totals));
    if (pool.length >= 2 * POOL_LIMIT) {
      pool.sort((a, b) => b.score - a.score);
      pool.length = POOL_LIMIT;
    }
  }

  const hashes = new Set<string>();
  const pickLayouts = (pool: RankedPlan[]): Layout[] => {
    const picked: Layout[] = [];
    pickDiverse(pool, resolved.maxResults, ({ plan }) => {
      const level = levelHeading(layTrack(plan, transits));
      const layout: Layout = {
        schemaVersion: LAYOUT_SCHEMA_VERSION,
        catalogueVersion: catalogue.version,
        placements: toPlacements(layTrack(plan, transits, level)),
      };
      const hash = canonicalHash(layout, catalogue);
      if (hashes.has(hash)) {
        return false;
      }
      hashes.add(hash);
      // The connection engine has the final say on every layout shown.
      if (!validateLayout(layout, catalogue).valid) {
        return false;
      }
      picked.push(layout);
      return true;
    });
    return picked;
  };

  // Ranked apart and then alternated, so neither kind crowds out the other.
  const eights = pickLayouts(figureEights);
  const rest = pickLayouts(others);
  const candidates: Layout[] = [];
  for (let i = 0; i < Math.max(eights.length, rest.length); i++) {
    candidates.push(...eights.slice(i, i + 1), ...rest.slice(i, i + 1));
  }
  candidates.length = Math.min(candidates.length, resolved.maxResults);

  callbacks?.onProgress?.({ explored, found, elapsedMs: Date.now() - startTime });

  let message: string | undefined;
  if (candidates.length === 0) {
    message = 'No valid layout found';
  } else if (!canLoop) {
    message = `A closed loop needs at least ${CURVES_PER_LOOP} curves and you have ${budget.curves}, so these layouts have open ends.`;
  } else if (budget.crossings > 0 && !canCross) {
    message = `Your crossing isn't used: a figure of eight needs at least ${CURVES_PER_FIGURE_EIGHT} curves and ${STRAIGHTS_PER_FIGURE_EIGHT} full straights, and you have ${budget.curves} and ${budget.straights}.`;
  }

  return { candidates, exhausted: stoppedEarly, explored, message };
}
