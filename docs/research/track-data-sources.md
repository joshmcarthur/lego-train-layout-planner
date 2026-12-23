# Track data sources

**Date:** 2026-12-23

Where the planner's set contents come from, and why it does not look them up
online.

## Lego set contents

Counts in `src/packages/inventory/track-sets.ts`, taken from search results
quoting these pages:

| Set | Curved | Straight | Switches | Source |
|-----|--------|----------|----------|--------|
| 60197 Passenger Train | 16 | 4 | – | [Lego](https://www.lego.com/en-us/product/60197) |
| 60198 Cargo Train | 16 | 16 | 1 left | [Lego](https://www.lego.com/product/60198); side from [Toys Period](https://www.toysperiod.com/lego-set-reference/city/lego-60198-cargo-train/) |
| 60336 Freight Train | 16 | 16 | 1 right | [Lego](https://www.lego.com/product/60336); side from [Brick Owl](https://www.brickowl.com/catalog/lego-freight-train-set-60336/inventory) |
| 60337 Express Passenger Train | 16 | 8 | – | [Lego](https://www.lego.com/en-us/product/60337) |
| 60205 Tracks | 4 | 8 | – (8 flexible) | [Lego](https://www.lego.com/product/tracks-60205) |
| 60238 Switch Tracks | 4 | – | 1 left, 1 right | [Lego](https://www.lego.com/en-us/product/switch-tracks-60238) |

The pages themselves could not be opened from the build environment, so check a
count against the set's own page before relying on it elsewhere.

## Live lookup

[Rebrickable](https://rebrickable.com/api/) has an API for set inventories and
asks bulk users to take its CSV downloads instead. The planner is a static site
with no server, so an API key would be visible to every visitor. The handful of
sets that contain track change rarely, so a small checked table is simpler and
works offline. Rebrickable's terms were not reviewed; do that before importing
its data.
