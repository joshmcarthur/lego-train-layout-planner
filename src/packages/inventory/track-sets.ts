/** Lego products that contain track, so people can enter what they own by set. */
export interface TrackSet {
  /** Lego set number. */
  id: string;
  name: string;
  counts: Record<string, number>;
  /** Track in the box that the planner cannot place. */
  unsupported?: string;
}

/** Counts and sources: docs/research/track-data-sources.md. */
export const TRACK_SETS: readonly TrackSet[] = [
  {
    id: '60197',
    name: 'Passenger Train',
    counts: { 'curve-r40': 16, 'straight-16': 4 },
  },
  {
    id: '60198',
    name: 'Cargo Train',
    counts: { 'curve-r40': 16, 'straight-16': 16, 'switch-left': 1 },
  },
  {
    id: '60336',
    name: 'Freight Train',
    counts: { 'curve-r40': 16, 'straight-16': 16, 'switch-right': 1 },
  },
  {
    id: '60337',
    name: 'Express Passenger Train',
    counts: { 'curve-r40': 16, 'straight-16': 8 },
  },
  {
    id: '60470',
    name: 'Explorer Train',
    counts: { 'curve-r40': 16, 'straight-16': 6 },
  },
  {
    id: '60508',
    name: 'Police Train Heist',
    counts: { 'curve-r40': 16, 'straight-16': 6 },
  },
  {
    id: '10361',
    name: 'Holiday Express Train',
    counts: { 'curve-r40': 16 },
  },
  {
    id: '60205',
    name: 'Tracks',
    counts: { 'curve-r40': 4, 'straight-16': 8 },
    unsupported: '8 flexible tracks',
  },
  {
    id: '60238',
    name: 'Switch Tracks',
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
