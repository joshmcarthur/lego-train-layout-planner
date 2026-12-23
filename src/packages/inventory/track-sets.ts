/** Lego products that contain track, so people can enter what they own by set. */
export interface TrackSet {
  /** Lego set number. */
  id: string;
  name: string;
  /** Train sets hold a full loop; packs extend one. */
  kind: 'train' | 'pack';
  counts: Record<string, number>;
  /** Track in the box that the planner cannot place. */
  unsupported?: string;
}

/** Counts and sources: docs/research/track-data-sources.md. */
export const TRACK_SETS: readonly TrackSet[] = [
  {
    id: '60197',
    name: 'Passenger Train',
    kind: 'train',
    counts: { 'curve-r40': 16, 'straight-16': 4 },
  },
  {
    id: '60198',
    name: 'Cargo Train',
    kind: 'train',
    counts: { 'curve-r40': 16, 'straight-16': 16, 'switch-left': 1 },
  },
  {
    id: '60336',
    name: 'Freight Train',
    kind: 'train',
    counts: { 'curve-r40': 16, 'straight-16': 16, 'switch-right': 1 },
  },
  {
    id: '60337',
    name: 'Express Passenger Train',
    kind: 'train',
    counts: { 'curve-r40': 16, 'straight-16': 8 },
  },
  {
    id: '60205',
    name: 'Tracks',
    kind: 'pack',
    counts: { 'curve-r40': 4, 'straight-16': 8 },
    unsupported: '8 flexible tracks',
  },
  {
    id: '60238',
    name: 'Switch Tracks',
    kind: 'pack',
    counts: { 'curve-r40': 4, 'switch-left': 1, 'switch-right': 1 },
  },
];

export function addCounts(
  a: Record<string, number>,
  b: Record<string, number>,
): Record<string, number> {
  const sum = { ...a };
  for (const [key, count] of Object.entries(b)) {
    sum[key] = (sum[key] ?? 0) + count;
  }
  return sum;
}

export function countSets(sets: readonly TrackSet[]): Record<string, number> {
  return sets.reduce<Record<string, number>>((sum, set) => addCounts(sum, set.counts), {});
}

/** A collection someone might really own: one train set and up to three packs. */
export function randomCollection(random: () => number = Math.random): TrackSet[] {
  const pick = (sets: TrackSet[]): TrackSet => sets[Math.floor(random() * sets.length)]!;
  const packs = TRACK_SETS.filter((set) => set.kind === 'pack');
  const collection = [pick(TRACK_SETS.filter((set) => set.kind === 'train'))];
  const extras = Math.floor(random() * 4);
  for (let i = 0; i < extras; i++) {
    collection.push(pick(packs));
  }
  return collection;
}
