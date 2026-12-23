import type { LaidTrack } from './lay-track.ts';
import type { TrackPlan } from './plan.ts';

export interface RankedPlan {
  plan: TrackPlan;
  score: number;
  /** Shape measurements that ignore rotation and mirroring. */
  shape: number[];
}

const SWITCHES = new Set(['switch-left', 'switch-right']);

export function rankPlan(
  plan: TrackPlan,
  track: LaidTrack,
  totals: { pieces: number; switches: number },
): RankedPlan {
  const { pieces, outline } = track;
  const switches = pieces.filter((piece) => SWITCHES.has(piece.transit.pieceId)).length;

  let bends = 0;
  let sameWay = 0;
  plan.turns.forEach((turn, index) => {
    const previous =
      index > 0 ? plan.turns[index - 1] : plan.closed ? plan.turns.at(-1) : undefined;
    if (previous !== undefined && previous !== turn) {
      bends += 1;
    }
    sameWay += turn;
  });

  // Lone straights between curves look accidental; long runs look planned.
  let shortRuns = 0;
  let passing = 0;
  for (const tokens of plan.slots) {
    if (tokens.length === 1 && tokens[0] === 'straight') {
      shortRuns += 1;
    }
    passing += tokens.filter(
      (token) => typeof token === 'object' && token.kind === 'passing',
    ).length;
  }

  const widths: number[] = [];
  for (let step = 0; step < 16; step++) {
    const cos = Math.cos((step * Math.PI) / 16);
    const sin = Math.sin((step * Math.PI) / 16);
    let min = 0;
    let max = 0;
    for (const { x, y } of outline) {
      const projected = x * cos + y * sin;
      min = Math.min(min, projected);
      max = Math.max(max, projected);
    }
    widths.push(max - min);
  }
  const longest = Math.max(...widths);
  const narrowest = Math.min(...widths);

  let doubleArea = 0;
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length]!;
    doubleArea += point.x * next.y - next.x * point.y;
  });
  const solidity = Math.abs(doubleArea) / 2 / Math.max(1, longest * narrowest);

  const score =
    pieces.length / totals.pieces +
    (totals.switches > 0 ? (0.3 * switches) / totals.switches : 0) +
    0.05 * Math.min(2, passing) -
    0.02 * bends -
    0.02 * shortRuns;

  return {
    plan,
    score,
    shape: [
      (2 * narrowest) / Math.max(1, longest),
      longest / 120,
      2 * solidity,
      bends / 4,
      Math.abs(sameWay) / 16,
      passing / 2,
      (switches - 2 * passing) / 2,
    ],
  };
}

function shapeDistance(a: number[], b: number[]): number {
  return a.reduce((sum, value, index) => sum + Math.abs(value - b[index]!), 0);
}

/**
 * Pick high-scoring plans that differ from each other: each step takes the best
 * score after a penalty for resembling a plan already taken.
 */
export function pickDiverse(
  ranked: RankedPlan[],
  count: number,
  accept: (candidate: RankedPlan) => boolean,
): RankedPlan[] {
  const pool = ranked.map((candidate) => ({ candidate, nearest: Infinity }));
  const picked: RankedPlan[] = [];

  while (picked.length < count && pool.length > 0) {
    let bestIndex = 0;
    let bestValue = -Infinity;
    pool.forEach(({ candidate, nearest }, index) => {
      const value = candidate.score - 0.5 * Math.exp(-3 * nearest);
      if (value > bestValue) {
        bestValue = value;
        bestIndex = index;
      }
    });

    const [{ candidate }] = pool.splice(bestIndex, 1) as [(typeof pool)[number]];
    if (!accept(candidate)) {
      continue;
    }
    picked.push(candidate);
    for (const entry of pool) {
      entry.nearest = Math.min(entry.nearest, shapeDistance(entry.candidate.shape, candidate.shape));
    }
  }

  return picked;
}
