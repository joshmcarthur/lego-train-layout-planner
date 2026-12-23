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
 * A figure of eight is two such sums, one for each lobe.
 */

/** Curves in a full turn; fewer cannot close a loop. */
export const CURVES_PER_LOOP = 16;
/** Two lobes of 270° each. */
export const CURVES_PER_FIGURE_EIGHT = 24;
/** Straights each arm of a figure of eight needs before anything is added. */
const ARM_STRAIGHTS = 2;
/** Two lobes with two arms each. */
export const STRAIGHTS_PER_FIGURE_EIGHT = 4 * ARM_STRAIGHTS;
/** Straights that offset one end of a detour: 2 × R40 / 16 studs. */
const DETOUR_STRAIGHTS = 5;
/** Beyond this many detours a layout only gets more tangled. */
const MAX_DETOURS = 10;

export interface PieceBudget {
  straights: number;
  curves: number;
  switchesLeft: number;
  switchesRight: number;
  crossings: number;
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
/** `crossing` appears twice in a plan, once for each way over the same piece. */
export type TrackToken = 'straight' | 'crossing' | Feature;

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

function slotHeadings(turns: number[], closed: boolean, startHeading = 0): number[] {
  const headings: number[] = [];
  let heading = startHeading;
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

/**
 * A stretch of track that must close on its own: a whole loop, or one lobe of a
 * figure of eight, which leaves the crossing and comes back at right angles.
 */
interface Section {
  closed: boolean;
  startHeading: number;
  /** Way round the section goes: +1 = right, −1 = left. */
  direction: number;
  turns: number[];
  /** Straights along heading h minus those along h + 8; must end at 0. */
  axis: number[];
}

function createSection(
  curves: number,
  direction: number,
  startHeading: number,
  closed: boolean,
): Section {
  return {
    closed,
    startHeading,
    direction,
    turns: new Array<number>(curves).fill(direction),
    axis: new Array<number>(8).fill(0),
  };
}

function advance(section: Section, heading: number, count: number): void {
  const h = mod16(heading);
  if (h < 8) {
    section.axis[h]! += count;
  } else {
    section.axis[h - 8]! -= count;
  }
}

function sectionHeadings({ turns, closed, startHeading }: Section): number[] {
  return slotHeadings(turns, closed, startHeading);
}

/** Insert `depth` curves one way then back; false if no slot has that heading. */
function insertDetour(
  section: Section,
  heading: number,
  depth: number,
  firstTurn: number,
  random: Random,
): boolean {
  const options = sectionHeadings(section).flatMap((h, index) => (h === heading ? [index] : []));
  if (options.length === 0) {
    return false;
  }
  section.turns.splice(
    random.pick(options),
    0,
    ...new Array<number>(depth).fill(firstTurn),
    ...new Array<number>(depth).fill(-firstTurn),
  );
  const highest = firstTurn > 0 ? heading + depth : heading;
  advance(section, highest + 4 - depth, DETOUR_STRAIGHTS);
  advance(section, highest + 4, -DETOUR_STRAIGHTS);
  return true;
}

/**
 * Add detours, features and straights so that every section closes exactly.
 * Returns the slots of each section, or null if the pieces do not suffice.
 */
function fillSections(
  sections: Section[],
  available: PieceBudget,
  random: Random,
): TrackToken[][][] | null {
  const needed = sections.reduce((sum, { turns }) => sum + turns.length, 0);
  if (available.curves < needed) {
    return null;
  }

  const budget = { ...available };
  const features = drawFeatures(budget, budget.curves - needed, random);
  let curves = budget.curves - needed;

  for (let count = 0; count < MAX_DETOURS && curves >= 2 && random.chance(0.8); count++) {
    const section = random.pick(sections);
    const depth = Math.min(random.pick([1, 2, 2, 3, 4, 4, 4]), Math.floor(curves / 2));
    const heading = random.pick(sectionHeadings(section));
    const firstTurn = random.chance(0.7) ? -section.direction : section.direction;
    if (insertDetour(section, heading, depth, firstTurn, random)) {
      curves -= 2 * depth;
    }
    // The same detour on the opposite side cancels it without any straights.
    if (
      curves >= 2 * depth &&
      random.chance(0.6) &&
      insertDetour(section, mod16(heading + 8), depth, firstTurn, random)
    ) {
      curves -= 2 * depth;
    }
  }

  const mainAxis = random.int(8);
  const preferred = random.chance(0.6)
    ? [mainAxis, (mainAxis + 4) % 8]
    : [mainAxis, random.int(8)];

  const work = sections.map((section) => {
    const headings = sectionHeadings(section);
    const slotsByHeading: number[][] = Array.from({ length: 16 }, () => []);
    headings.forEach((heading, slot) => slotsByHeading[heading]!.push(slot));
    // A lobe does not face every way; it always has both ends of axes 0 and 4.
    const usable = (h: number) =>
      slotsByHeading[h]!.length > 0 && slotsByHeading[h + 8]!.length > 0;
    const axes = preferred.filter(usable);
    return {
      section,
      headings,
      slotsByHeading,
      axes: axes.length > 0 ? axes : [0, 4],
      // Keep straights of one heading together so they read as deliberate runs.
      favourite: slotsByHeading.map((slots) => (slots.length > 0 ? random.pick(slots) : -1)),
      placed: [] as Array<{ slot: number; feature: Feature }>,
      straightSlots: [] as number[],
    };
  });
  type Work = (typeof work)[number];

  for (const feature of features) {
    const { section, axes, slotsByHeading, placed } = random.pick(work);
    const heading = mod16(random.pick(axes) + (random.chance(0.5) ? 8 : 0));
    advance(section, heading, featureUnits(feature));
    placed.push({ slot: random.pick(slotsByHeading[heading]!), feature });
  }

  const addStraights = (
    { slotsByHeading, favourite, straightSlots }: Work,
    heading: number,
    count: number,
  ): void => {
    for (let i = 0; i < count; i++) {
      straightSlots.push(
        random.chance(0.85) ? favourite[heading]! : random.pick(slotsByHeading[heading]!),
      );
    }
  };

  let straights = budget.straights;
  for (const item of work) {
    for (let h = 0; h < 8; h++) {
      const excess = item.section.axis[h]!;
      if (excess === 0) {
        continue;
      }
      const heading = excess > 0 ? h + 8 : h;
      straights -= Math.abs(excess);
      if (straights < 0 || item.slotsByHeading[heading]!.length === 0) {
        return null;
      }
      addStraights(item, heading, Math.abs(excess));
    }
  }

  // Half the time, lengthen both lobes of a figure of eight alike.
  const together = work.length > 1 && random.chance(0.5);
  const lengthen = (item: Work, h: number): void => {
    addStraights(item, h, 1);
    addStraights(item, h + 8, 1);
    straights -= 2;
  };
  while (together && straights >= 2 * work.length && random.chance(0.97)) {
    // The lobes are half-turn images of each other, so the axes match.
    const h = random.pick([0, 4]);
    work.forEach((item) => lengthen(item, h));
  }
  while (!together && straights >= 2 && random.chance(0.97)) {
    const item = random.pick(work);
    lengthen(item, random.pick(item.axes));
  }

  // An odd straight cannot go in the loop, but can lengthen a spur.
  const spur = features.find((feature) => feature.kind === 'spur');
  if (spur && straights === 1) {
    spur.length += 1;
  }

  return work.map(({ headings, placed, straightSlots }) =>
    fillSlots(headings, placed, straightSlots, random),
  );
}

/** Draw a random loop that closes exactly, or null if the pieces do not suffice. */
export function drawLoopPlan(available: PieceBudget, random: Random): TrackPlan | null {
  const loop = createSection(CURVES_PER_LOOP, 1, 0, true);
  const filled = fillSections([loop], available, random);
  return filled && { closed: true, turns: loop.turns, slots: filled[0]! };
}

export function canMakeFigureEight({ crossings, curves, straights }: PieceBudget): boolean {
  return (
    crossings > 0 && curves >= CURVES_PER_FIGURE_EIGHT && straights >= STRAIGHTS_PER_FIGURE_EIGHT
  );
}

/**
 * Draw a figure of eight. The first lobe leaves the crossing along heading 0,
 * turns right through 270° and returns along heading 12. The second carries on
 * from there, turns left through 270° and returns along heading 0.
 */
export function drawFigureEightPlan(available: PieceBudget, random: Random): TrackPlan | null {
  const lobes = [
    createSection(CURVES_PER_FIGURE_EIGHT / 2, 1, 0, false),
    createSection(CURVES_PER_FIGURE_EIGHT / 2, -1, 12, false),
  ];
  for (const lobe of lobes) {
    // The curves end 40 studs back along each arm and the crossing covers 8 of
    // those, so 32 studs, or two straights, are still to be made up on each.
    advance(lobe, 8, ARM_STRAIGHTS);
    advance(lobe, 4, ARM_STRAIGHTS);
  }

  const filled = fillSections(lobes, available, random);
  if (!filled) {
    return null;
  }
  const [first, second] = filled as [TrackToken[][], TrackToken[][]];
  return {
    closed: true,
    turns: lobes.flatMap(({ turns }) => turns),
    slots: [
      [...second.at(-1)!, 'crossing', ...first[0]!],
      ...first.slice(1, -1),
      [...first.at(-1)!, 'crossing', ...second[0]!],
      ...second.slice(1, -1),
    ],
  };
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
      } else if (token === 'crossing') {
        key += 'x';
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
