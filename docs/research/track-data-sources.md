# Track data sources

**Date:** 2026-12-23

Where the planner's set contents and extra pieces come from, and why it does not
look parts up online.

## BlueBrick

[BlueBrick](https://github.com/Lswbanban/BlueBrick) is a free layout editor. Its
[part library](https://github.com/Lswbanban/BlueBrickParts) (checked at commit
`c2c06b2`) stores the connection points and angles of each part in XML, in studs.
That is the same model as our ports, so it is a good independent check.

Exit positions relative to the entry port:

| Piece | BlueBrick file | BlueBrick | Planner |
|-------|----------------|-----------|---------|
| R40 curve | `Track/2867.8.xml` | 15.3073, 3.0448 | 15.3073, 3.0448 |
| Right switch branch | `Track/2859.8.xml` | 32.6927, 12.95518 | 32.6926, 12.95515 |
| R56 curve | `Custom/9VLongCurve.8.xml` | 21.4303, 4.2627 | 21.4303, 4.2627 |
| Half straight | `Track/9VHalfStraight.8.xml` | 8, 0 | 8, 0 |
| Quarter straight | `Track/9VQuarterStraight.8.xml` | 4, 0 | 4, 0 |
| 9V crossing | `Track/32087.8.xml` | 16 × 16, 90° | 16 × 16, 90° |

The 9V and current plastic parts share this geometry. The part repository has no
licence file, so none of its files or images are copied here. The pieces are
defined from their radius and length, and BlueBrick is only a check.

### Not added

- **4DBrix curves** turn 18° (R56), 15° (R72) or 11.25° (R88). The planner has 16
  headings of 22.5°, so they do not fit. The R56 curve in the planner is the
  22.5° kind, such as BrickTracks'.
- **Half curves** (11.25°) have the same problem.
- **Flexible track** (88492) has no fixed shape.

The generator can use one crossing, for a figure of eight. The other extra pieces
are placed by hand.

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
