# Extra track pieces

**Date:** 2026-12-23

How the pieces outside current Lego sets were chosen and measured.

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

The generator can use one crossing, for a figure of eight. The other pieces are
placed by hand.
