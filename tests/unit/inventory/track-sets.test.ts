import { describe, expect, it } from 'vitest';

import { countSets, createInventory, randomCollection, TRACK_SETS } from '@track-layout/inventory';
import { searchLayouts } from '@track-layout/layout-generator';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

describe('track sets', () => {
  it('only counts pieces the catalogue knows', () => {
    for (const set of TRACK_SETS) {
      for (const key of Object.keys(set.counts)) {
        expect(CATALOGUE_V1.getByInventoryKey(key), `${set.id} ${key}`).toBeDefined();
      }
    }
  });

  it('adds up repeated sets', () => {
    const pack = TRACK_SETS.find((set) => set.id === '60238')!;
    expect(countSets([pack, pack])).toEqual({
      'curve-r40': 8,
      'switch-left': 2,
      'switch-right': 2,
    });
  });

  it('every random collection makes a layout with the onboarding search limit', () => {
    let seed = 1;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let run = 0; run < 10; run++) {
      const sets = randomCollection(random);
      expect(sets.filter((set) => set.kind === 'train')).toHaveLength(1);
      expect(sets.length).toBeLessThanOrEqual(4);
      const result = searchLayouts(createInventory(countSets(sets), CATALOGUE_V1), {
        maxResults: 1,
        maxNodesExplored: 3000,
        seed: run,
      });
      expect(result.candidates, sets.map((set) => set.id).join()).toHaveLength(1);
    }
  });
});
