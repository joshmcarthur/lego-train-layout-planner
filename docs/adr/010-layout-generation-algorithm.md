# ADR-010: Layout generation algorithm

**Status:** Accepted (revised 2026-12-23; replaces greedy backtracking)  
**Date:** 2026-07-05  
**Plan:** [Plan 06: Layout generator](../plans/06-layout-generator.md)

## Context

Given a piece inventory, the app must offer a varied set of valid layouts that
someone would want to build, without freezing the page.

The first version was a depth-first search that added one piece at a time and
hoped to arrive back at the start. For a medium inventory it tried 28 positions
in 8 seconds and found no loop. Closing a loop by chance needs both ends to meet
within 0.01 studs, and search order alone rarely gets there.

## Decision

**Construct loops that close by definition, then keep the good ones.**

### Why closure can be guaranteed

A curve between headings *k* and *k + 1* moves the track by
`40 · (n(k) − n(k + 1))` whichever way it turns, where `n(k)` is the unit normal.
From this:

- Sixteen curves the same way sum to zero: a circle.
- A *detour* of *d* curves one way then *d* back moves the track by exactly five
  straights along one heading and minus five along another.
- A straight cancels a straight pointing the opposite way.

So closing a loop is integer counting: the straights along each of the eight
axes must sum to zero.

### Figures of eight

With a crossing, the track is one circuit made of two lobes. Each lobe leaves the
crossing, turns through 270° (twelve curves) and returns at right angles. The
curves end 40 studs back along each arm and the crossing covers 8 of them,
leaving 32 studs, exactly two straights. Each lobe is therefore balanced with the
same counting, starting from two straights owed on each arm. The minimum is 24
curves, 8 straights and the crossing. The second lobe turns the other way.

### Algorithm

For each attempt (`plan.ts`, `lay-track.ts`):

1. Choose features: passing loops (one left and one right switch, two curves)
   and spurs. A feature counts as straights on the main line.
2. Start from a circle, or half the time from two lobes if there is a usable
   crossing, and insert random detours, some paired with their
   opposite.
3. Balance every axis with straights; discard if there are too few. Spread the
   rest in opposite pairs, mostly in long runs.
4. Lay the pieces and check for overlaps on a reusable typed-array grid.

Then (`rank.ts`):

5. Score by share of pieces used, switches used, and few wiggles or stray single
   straights.
6. Pick 12 by score, penalising similarity to those already picked. Skip
   duplicates under translation, rotation and mirroring. Figures of eight and
   other layouts are picked separately and alternated.
7. Turn each so most straights run east–west, and pass it through
   `validateLayout`, which has the final say.

With fewer than 16 curves the same machinery builds end-to-end lines, and the
result message says why.

**Limits:** `maxResults=12`, `maxNodesExplored=20000` attempts, `timeoutMs=3000`,
250 pieces per layout.

### Worker API

`worker.ts` is the `new Worker()` entry; its logic is in `worker-handler.ts` so
that importing the package on a page does not install a message listener.

## Alternatives considered

| Alternative | Pros | Cons |
|-------------|------|------|
| Depth-first search | Simple | Almost never closes a loop |
| WebAssembly | 2–5× on tight loops | 20,000 attempts already take under a second in TypeScript; adds a toolchain. The old slowness was algorithmic |
| SAT/CP solver | Complete | Heavy dependency; closure is already solved exactly |

## Consequences

- The same seed gives the same candidates, unless the time limit is reached.
- Closures that rely on slack in real track joints are not found.
- At most one crossing is used, and only for a figure of eight. A loop inside a
  loop is not generated.
- Switches appear only in passing loops and spurs. Loops through a switch's
  diverging route, crossovers and reversing loops are not generated.

## References

- [ADR 003: Grid coordinate system](./003-grid-coordinate-system.md)
- [ADR 004: Port and connection model](./004-port-and-connection-model.md)
- [ADR 005: Route graph semantics](./005-route-graph-semantics.md)
- [Plan 06: Layout generator](../plans/06-layout-generator.md)
