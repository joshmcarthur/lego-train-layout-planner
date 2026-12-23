# Track data sources

**Date:** 2026-12-23

Where the planner's set contents come from, and why it does not look them up
online.

## Lego set contents

Counts in `src/packages/inventory/track-sets.ts`, checked against the
[Rebrickable CSV downloads](https://rebrickable.com/downloads/) of 2026-12-23:

| Set | Curved | Straight | Left | Right | Flexible |
|-----|--------|----------|------|-------|----------|
| [60197 Passenger Train](https://rebrickable.com/sets/60197-1/) | 16 | 4 | – | – | – |
| [60198 Cargo Train](https://rebrickable.com/sets/60198-1/) | 16 | 16 | 1 | – | – |
| [60336 Freight Train](https://rebrickable.com/sets/60336-1/) | 16 | 16 | – | 1 | – |
| [60337 Express Passenger Train](https://rebrickable.com/sets/60337-1/) | 16 | 8 | – | – | – |
| [60470 Explorer Train](https://rebrickable.com/sets/60470-1/) | 16 | 6 | – | – | – |
| [60508 Police Train Heist](https://rebrickable.com/sets/60508-1/) | 16 | 6 | – | – | – |
| [10361 Holiday Express Train](https://rebrickable.com/sets/10361-1/) | 16 | – | – | – | – |
| [60205 Tracks](https://rebrickable.com/sets/60205-1/) | 4 | 8 | – | – | 8 |
| [60238 Switch Tracks](https://rebrickable.com/sets/60238-1/) | 4 | – | 1 | 1 | – |

Part numbers counted in each column:

- Curved: `53400`, `2827`
- Straight: `53401`, `7389`, `2824` (with re-railer), `7442` (with lever)
- Left switch: `53406`
- Right switch: `53403`
- Flexible: `64022`

The planner treats the re-railer and lever pieces as ordinary 16-stud straights.
Their length has not been checked against a physical piece.

To repeat the check, take `inventories.csv`, `inventory_parts.csv` and
`parts.csv`. Use the highest inventory version of `<set>-1`, drop spare parts and
sum `quantity` for the part numbers above.

## Live lookup

[Rebrickable](https://rebrickable.com/api/) has an API for set inventories and
asks bulk users to take its CSV downloads instead. The planner is a static site
with no server, so an API key would be visible to every visitor. The handful of
sets that contain track change rarely, so a small checked table is simpler and
works offline. Rebrickable's terms were not reviewed; do that before importing
its data.
