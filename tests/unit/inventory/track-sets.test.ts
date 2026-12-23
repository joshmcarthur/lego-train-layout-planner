import { describe, expect, it } from 'vitest';

import { addCounts, TRACK_SETS } from '@track-layout/inventory';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

describe('track sets', () => {
  it('only counts pieces the catalogue knows', () => {
    for (const set of TRACK_SETS) {
      for (const key of Object.keys(set.counts)) {
        expect(CATALOGUE_V1.getByInventoryKey(key), `${set.id} ${key}`).toBeDefined();
      }
    }
  });

  it('adds a set to what is already owned', () => {
    const switches = TRACK_SETS.find((set) => set.id === '60238')!;
    const owned = { 'straight-16': 3, 'curve-r40': 1 };
    expect(addCounts(owned, switches.counts)).toEqual({
      'straight-16': 3,
      'curve-r40': 5,
      'switch-left': 1,
      'switch-right': 1,
    });
    expect(owned).toEqual({ 'straight-16': 3, 'curve-r40': 1 });
  });
});
