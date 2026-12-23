import type { Random } from './random.ts';

/**
 * Loops are constructed so that they always close, instead of searching for
 * piece sequences that happen to.
 *
 * Travelling along the track, a curve between headings k and k+1 has the same
 * displacement whichever way it turns: 40·(n(k) − n(k+1)), n(k) being the unit
 * normal of heading k. Sixteen same-way curves therefore sum to zero. Adding a
 * detour (d curves one way, then d back) displaces the track by exactly
 * 80 studs along one heading and −80 along another, i.e. 5 straights each.
 * A straight cancels a straight pointing the opposite way. So closing a loop is
 * integer bookkeeping: count straights per axis and make each axis sum to zero.
 */

/** Curves in a full turn; fewer cannot close a loop. */
export const CURVES_PER_LOOP = 16;
/** Straights that offset one end of a detour: 2 × R40 / 16 studs. */
const DETOUR_STRAIGHTS = 5;
/** Beyond this many detours a layout only gets more tangled. */
const MAX_DETOURS = 10;

export interface PieceBudget {
  straights: number;
  curves: number;
  switchesLeft: number;
  switchesRight: number;
}

export type Side = 'left' | 'right';

/** Parallel track leaving and rejoining the main line; `length` straights long. */
export interface PassingLoop {
  kind: 'passing';
  side: Side;
  length: number;
}

/** Dead-end branch. */
export interface Spur {
  kind: 'spur';
  hand: Side;
  /** Facing: the branch leaves in the direction of travel. */
  facing: boolean;
  /** A curve brings the branch parallel to the main line. */
  parallel: boolean;
  length: number;
}

export type Feature = PassingLoop | Spur;
export type TrackToken = 'straight' | Feature;

export interface TrackPlan {
  closed: boolean;
  /** +1 = right curve, −1 = left curve. */
  turns: number[];
  /** Straight track before each turn; an open plan has one more after the last. */
  slots: TrackToken[][];
}

/** Main-line length in straights (16 studs). A switch is 32 studs. */
function featureUnits(feature: Feature): number {
  // Two switches, a straight beside each S-bend, then the parallel section.
  return feature.kind === 'passing' ? 6 + feature.length : 2;
}

function mod16(value: number): number {
  return ((value % 16) + 16) % 16;
}

function slotHeadings(turns: number[], closed: boolean): number[] {
  const headings: number[] = [];
  let heading = 0;
  for (const turn of turns) {
    headings.push(heading);
    heading = mod16(heading + turn);
  }
  if (!closed) {
    headings.push(heading);
  }
  return headings;
}

/** Choose features, deducting their pieces from `budget`. */
function drawFeatures(budget: PieceBudget, spareCurves: number, random: Random): Feature[] {
  const features: Feature[] = [];
  let curves = spareCurves;

  while (
    budget.switchesLeft > 0 &&
    budget.switchesRight > 0 &&
    curves >= 2 &&
    budget.straights >= 2 &&
    random.chance(0.75)
  ) {
    const longest = Math.min(4, Math.floor((budget.straights - 2) / 2));
    const length = random.int(longest + 1);
    features.push({ kind: 'passing', side: random.pick(['left', 'right']), length });
    budget.switchesLeft -= 1;
    budget.switchesRight -= 1;
    budget.straights -= 2 + 2 * length;
    budget.curves -= 2;
    curves -= 2;
  }

  while (budget.switchesLeft + budget.switchesRight > 0 && budget.straights >= 1 && random.chance(0.75)) {
    const hand: Side =
      random.int(budget.switchesLeft + budget.switchesRight) < budget.switchesLeft
        ? 'left'
        : 'right';
    const parallel = curves >= 1 && random.chance(0.8);
    const length = 1 + random.int(Math.min(3, budget.straights));
    features.push({ kind: 'spur', hand, facing: random.chance(0.5), parallel, length });
    if (hand === 'left') {
      budget.switchesLeft -= 1;
    } else {
      budget.switchesRight -= 1;
    }
    budget.straights -= length;
    if (parallel) {
      budget.curves -= 1;
      curves -= 1;
    }
  }

  return features;
}

/** Put features and straights into slots, keeping each slot's straights in runs. */
function fillSlots(
  headings: number[],
  features: Array<{ slot: number; feature: Feature }>,
  straightSlots: number[],
  random: Random,
): TrackToken[][] {
  const slots: TrackToken[][] = headings.map(() => []);
  for (const { slot, feature } of features) {
    slots[slot]!.push(feature);
  }
  for (const slot of straightSlots) {
    if (random.chance(0.5)) {
      slots[slot]!.push('straight');
    } else {
      slots[slot]!.unshift('straight');
    }
  }
  return slots;
}

/** Draw a random loop that closes exactly, or null if the pieces do not suffice. */
export function drawLoopPlan(available: PieceBudget, random: Random): TrackPlan | null {
  if (available.curves < CURVES_PER_LOOP) {
    return null;
  }

  const budget = { ...available };
  const features = drawFeatures(budget, budget.curves - CURVES_PER_LOOP, random);

  // axis[h] = straights along heading h minus those along h + 8; must end at 0.
  const axis = new Array<number>(8).fill(0);
  const advance = (heading: number, count: number): void => {
    const h = mod16(heading);
    if (h < 8) {
      axis[h]! += count;
    } else {
      axis[h - 8]! -= count;
    }
  };

  const turns = new Array<number>(CURVES_PER_LOOP).fill(1);
  let curves = budget.curves - CURVES_PER_LOOP;

  const insertDetour = (heading: number, depth: number, firstTurn: number): void => {
    const headings = slotHeadings(turns, true);
    const options = headings.flatMap((h, index) => (h === heading ? [index] : []));
    const at = random.pick(options);
    turns.splice(
      at,
      0,
      ...new Array<number>(depth).fill(firstTurn),
      ...new Array<number>(depth).fill(-firstTurn),
    );
    const highest = firstTurn > 0 ? heading + depth : heading;
    advance(highest + 4 - depth, DETOUR_STRAIGHTS);
    advance(highest + 4, -DETOUR_STRAIGHTS);
    curves -= 2 * depth;
  };

  for (let count = 0; count < MAX_DETOURS && curves >= 2 && random.chance(0.8); count++) {
    const depth = Math.min(random.pick([1, 2, 2, 3, 4, 4, 4]), Math.floor(curves / 2));
    const heading = random.int(16);
    const firstTurn = random.chance(0.7) ? -1 : 1;
    insertDetour(heading, depth, firstTurn);
    // The same detour on the opposite side cancels it without any straights.
    if (curves >= 2 * depth && random.chance(0.6)) {
      insertDetour(mod16(heading + 8), depth, firstTurn);
    }
  }

  const headings = slotHeadings(turns, true);
  const slotsByHeading: number[][] = Array.from({ length: 16 }, () => []);
  headings.forEach((heading, slot) => slotsByHeading[heading]!.push(slot));

  const mainAxis = random.int(8);
  const axes = random.chance(0.6) ? [mainAxis, (mainAxis + 4) % 8] : [mainAxis, random.int(8)];

  const placed = features.map((feature) => {
    const heading = mod16(random.pick(axes) + (random.chance(0.5) ? 8 : 0));
    advance(heading, featureUnits(feature));
    return { slot: random.pick(slotsByHeading[heading]!), feature };
  });

  // Keep straights of one heading together so they read as deliberate runs.
  const favourite = slotsByHeading.map((slots) => random.pick(slots));
  const straightSlots: number[] = [];
  const addStraights = (heading: number, count: number): void => {
    for (let i = 0; i < count; i++) {
      straightSlots.push(
        random.chance(0.85) ? favourite[heading]! : random.pick(slotsByHeading[heading]!),
      );
    }
  };

  let straights = budget.straights;
  for (let h = 0; h < 8; h++) {
    const count = Math.abs(axis[h]!);
    straights -= count;
    if (straights < 0) {
      return null;
    }
    addStraights(axis[h]! > 0 ? h + 8 : h, count);
  }

  while (straights >= 2 && random.chance(0.97)) {
    const h = random.pick(axes);
    addStraights(h, 1);
    addStraights(h + 8, 1);
    straights -= 2;
  }

  // An odd straight cannot go in the loop, but can lengthen a spur.
  const spur = features.find((feature) => feature.kind === 'spur');
  if (spur && straights === 1) {
    spur.length += 1;
  }

  return { closed: true, turns, slots: fillSlots(headings, placed, straightSlots, random) };
}

/** Draw a random end-to-end line. */
export function drawLinePlan(available: PieceBudget, random: Random): TrackPlan {
  const budget = { ...available };
  const features = drawFeatures(budget, budget.curves, random);

  const turns: number[] = [];
  const sectionSlots = [0];
  let curves = budget.curves;
  let direction = random.pick([-1, 1]);
  while (curves > 0 && random.chance(0.97)) {
    const arc = Math.min(curves, random.pick([1, 2, 2, 4, 4, 8]));
    for (let i = 0; i < arc; i++) {
      turns.push(direction);
    }
    curves -= arc;
    sectionSlots.push(turns.length);
    if (random.chance(0.4)) {
      direction = -direction;
    }
  }

  const headings = slotHeadings(turns, false);
  const placed = features.map((feature) => ({ slot: random.pick(sectionSlots), feature }));
  const straightSlots: number[] = [];
  let straights = budget.straights;
  while (straights > 0) {
    const run = Math.min(straights, 1 + random.int(4));
    const slot = random.pick(sectionSlots);
    for (let i = 0; i < run; i++) {
      straightSlots.push(slot);
    }
    straights -= run;
  }

  return { closed: false, turns, slots: fillSlots(headings, placed, straightSlots, random) };
}

/** Compact identity of a plan, for skipping exact repeats. */
export function planKey(plan: TrackPlan): string {
  let key = plan.closed ? 'o' : '-';
  plan.slots.forEach((tokens, slot) => {
    for (const token of tokens) {
      if (token === 'straight') {
        key += 's';
      } else if (token.kind === 'passing') {
        key += `p${token.side[0]}${token.length}`;
      } else {
        key += `b${token.hand[0]}${token.facing ? 'f' : 't'}${token.parallel ? 'p' : 'd'}${token.length}`;
      }
    }
    const turn = plan.turns[slot];
    if (turn !== undefined) {
      key += turn > 0 ? 'R' : 'L';
    }
  });
  return key;
}
